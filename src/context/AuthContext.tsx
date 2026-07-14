import { GoogleSignin } from '@react-native-google-signin/google-signin';
import * as Location from 'expo-location';
import {
  signOut as firebaseSignOut,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithCredential,
  User,
} from 'firebase/auth';
import { createContext, ReactNode, useContext, useEffect, useState } from 'react';
import { createUserProfile, DBUser, getUserByEmail, updateUserProfile } from '../services/api';
import { auth } from '../services/firebaseConfig';
import { isWithinRadius } from '../utils/location';

interface AuthContextType {
  user: User | null;
  dbUser: DBUser | null;
  loading: boolean;
  signInWithGoogle: () => Promise<User>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const OFFICE_LATITUDE = -6.5817537;
const OFFICE_LONGITUDE = 106.8103691;
const OFFICE_RADIUS_METERS = 300;

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [dbUser, setDbUser] = useState<DBUser | null>(null);
  const [loading, setLoading] = useState(true);

  const validateOfficeAccess = async (): Promise<void> => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        return;
      }

      const location = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Low });
      const radiusCheck = isWithinRadius(
        location.coords.latitude,
        location.coords.longitude,
        OFFICE_LATITUDE,
        OFFICE_LONGITUDE,
        OFFICE_RADIUS_METERS
      );

      if (!radiusCheck.within) {
        console.warn(`Location outside office radius (${radiusCheck.distance}m); continuing in demo mode.`);
      }
    } catch (error) {
      console.warn('Location validation skipped:', error);
    }
  };

  const syncUserWithMockApi = async (firebaseUser: User): Promise<DBUser> => {
    const email = firebaseUser.email || '';
    if (!email) {
      throw new Error('Email pengguna tidak tersedia.');
    }

    let databaseUser = await getUserByEmail(email);

    if (!databaseUser) {
      databaseUser = await createUserProfile({
        email,
        name: firebaseUser.displayName || 'Karyawan',
        employeeId: `EMP-${Math.floor(1000 + Math.random() * 9000)}`,
        workStart: '13:00',
        workEnd: '17:00',
        checkInOpen: '12:50',
        checkInClose: '13:10',
        officeLatitude: OFFICE_LATITUDE,
        officeLongitude: OFFICE_LONGITUDE,
        officeRadius: OFFICE_RADIUS_METERS,
      });
    } else if (
      databaseUser.officeLatitude !== OFFICE_LATITUDE ||
      databaseUser.officeLongitude !== OFFICE_LONGITUDE ||
      databaseUser.officeRadius !== OFFICE_RADIUS_METERS
    ) {
      databaseUser = await updateUserProfile(databaseUser.id, {
        ...databaseUser,
        officeLatitude: OFFICE_LATITUDE,
        officeLongitude: OFFICE_LONGITUDE,
        officeRadius: OFFICE_RADIUS_METERS,
      });
    }

    await validateOfficeAccess();
    return databaseUser;
  };

  // Configure Google Sign-In and check status
  useEffect(() => {
    const webClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
    
    // Configure Google Sign-In only if we have a valid key
    const isPlaceholder = !webClientId || webClientId === 'PLACEHOLDER_GOOGLE_WEB_CLIENT_ID.apps.googleusercontent.com';
    GoogleSignin.configure({
      webClientId: isPlaceholder ? undefined : webClientId,
    });

    let isMounted = true;

    // Listen to Firebase authentication state
    const unsubscribeFirebase = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        try {
          const databaseUser = await syncUserWithMockApi(firebaseUser);
          if (isMounted) {
            setDbUser(databaseUser);
            setUser(firebaseUser);
          }
        } catch (error) {
          console.error('Error syncing user with MockAPI:', error);
          if (isMounted) {
            setUser(firebaseUser);
            setDbUser(null);
          }
        } finally {
          if (isMounted) {
            setLoading(false);
          }
        }
      } else {
        // If Firebase session is null, attempt silent sign-in with Google if available
        try {
          const hasPrevious = await GoogleSignin.hasPreviousSignIn();
          if (hasPrevious && !isPlaceholder) {
            const response = await GoogleSignin.signInSilently();
            // Handle both older and newer SDK shapes for the ID Token
            const idToken = response.data?.idToken || (response as any).idToken;
            
            if (idToken && isMounted) {
              const credential = GoogleAuthProvider.credential(idToken);
              const userCredential = await signInWithCredential(auth, credential);
              await syncUserWithMockApi(userCredential.user);
              setUser(userCredential.user);
            } else if (isMounted) {
              setUser(null);
              setDbUser(null);
              setLoading(false);
            }
          } else if (isMounted) {
            setUser(null);
            setDbUser(null);
            setLoading(false);
          }
        } catch (error) {
          console.log('Silent Google Sign-In failed or was not configured:', error);
          if (isMounted) {
            setUser(null);
            setDbUser(null);
            setLoading(false);
          }
        }
      }
    });

    return () => {
      isMounted = false;
      unsubscribeFirebase();
    };
  }, []);

  const signInWithGoogle = async (): Promise<User> => {
    try {
      await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
      const response = await GoogleSignin.signIn();
      
      const idToken = response.data?.idToken || (response as any).idToken;
      if (!idToken) {
        throw new Error('Google Sign-In failed: No ID Token received.');
      }
      
      const credential = GoogleAuthProvider.credential(idToken);
      const userCredential = await signInWithCredential(auth, credential);
      await syncUserWithMockApi(userCredential.user);
      return userCredential.user;
    } catch (error) {
      console.error('Google Sign-In Error details:', error);
      throw error;
    }
  };

  const signOut = async (): Promise<void> => {
    try {
      // Safely attempt Google sign-out and ignore errors if not currently signed in
      try {
        await GoogleSignin.signOut();
      } catch (googleError) {
        console.log('Google Sign-Out resolved/skipped:', googleError);
      }
      await firebaseSignOut(auth);
      setDbUser(null);
    } catch (error) {
      console.error('Error signing out:', error);
      throw error;
    }
  };

  return (
    <AuthContext.Provider value={{ user, dbUser, loading, signInWithGoogle, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
