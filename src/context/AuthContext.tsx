import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  User
} from 'firebase/auth';
import { doc, getDoc, onSnapshot, updateDoc, Timestamp } from 'firebase/firestore';
import { auth, db } from '../../firebase';
import { crearUserDataLocal, obtenerAuthLocal } from '../lib/authLocal';
import { AuthContextType, AuthState, UserData } from '../types/auth';
import { USERS_COLLECTION } from '../constants/collections';
import { ROLES } from '../constants/roles';
import { DESKTOP_MODULES } from '../constants/modules';
import { canUserAccessModule } from '../utils/permissions';
import { getDeviceFingerprint, DeviceInfo } from '../utils/deviceFingerprint';
import { APP_VERSION } from '../constants/version';

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

interface AuthProviderProps {
  children: React.ReactNode;
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [state, setState] = useState<AuthState>({
    user: null,
    userData: null,
    loading: true,
    error: null,
    isAuthenticated: false,
    deviceBlocked: false,
    deviceInfo: null,
  });

  type FetchUserDataResult =
    | { status: 'found'; userData: UserData }
    | { status: 'not_found' }
    | { status: 'error' };

  // Obtener datos del usuario desde Firestore
  const fetchUserData = async (user: User): Promise<FetchUserDataResult> => {
    try {
      const userDoc = await getDoc(doc(db, USERS_COLLECTION, user.uid));
      if (userDoc.exists()) {
        return {
          status: 'found',
          userData: { ...userDoc.data(), ID: userDoc.id } as UserData,
        };
      }
      return { status: 'not_found' };
    } catch (error) {
      console.error('Error fetching user data:', error);
      return { status: 'error' };
    }
  };

  // Guardar versión de la app desktop
  const saveDesktopVersion = (userId: string) => {
    updateDoc(doc(db, USERS_COLLECTION, userId), {
      VERSION_APP_DESKTOP: APP_VERSION,
      FECHA_VERSION_APP_DESKTOP: Timestamp.now(),
    }).catch(() => {});
  };

  // Verificar si el dispositivo está autorizado
  const checkDeviceAuthorization = async (
    userData: UserData,
    userId: string
  ): Promise<{ blocked: boolean; deviceInfo: DeviceInfo | null }> => {
    if (!userData.DEVICE_PROTECTION_ENABLED) {
      return { blocked: false, deviceInfo: null };
    }

    const device = await getDeviceFingerprint();
    const authorizedDevices = userData.AUTHORIZED_DEVICES ?? [];
    const pendingDevices = userData.PENDING_DEVICES ?? [];

    const isAuthorized = authorizedDevices.some(
      (d) => d.deviceId === device.deviceId
    );

    if (isAuthorized) {
      return { blocked: false, deviceInfo: device };
    }

    // Registrar como pendiente si no existe ya
    const alreadyPending = pendingDevices.some(
      (d) => d.deviceId === device.deviceId
    );

    if (!alreadyPending) {
      await updateDoc(doc(db, USERS_COLLECTION, userId), {
        PENDING_DEVICES: [
          ...pendingDevices,
          {
            deviceId: device.deviceId,
            platform: device.platform,
            label: device.label,
            requestedAt: Timestamp.now(),
            userId,
            systemInfo: device.systemInfo ?? {},
          },
        ],
      });
    }

    return { blocked: true, deviceInfo: device };
  };

  // Login
  const login = async (email: string, password: string): Promise<void> => {
    try {
      setState(prev => ({ ...prev, loading: true, error: null }));

      if (import.meta.env.DEV && import.meta.env.VITE_AUTH_LOCAL === 'true') {
        const usuarioLocal = obtenerAuthLocal().iniciarSesion(email);
        const userData = crearUserDataLocal(usuarioLocal);
        setState(prev => ({
          ...prev,
          user: usuarioLocal as unknown as User,
          userData,
          isAuthenticated: true,
          loading: false,
          error: null,
          deviceBlocked: false,
          deviceInfo: null,
        }));
        return;
      }

      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      const resultado = await fetchUserData(userCredential.user);

      if (resultado.status === 'not_found') {
        await signOut(auth);
        throw new Error('Usuario no encontrado en la base de datos');
      }

      if (resultado.status === 'error') {
        throw new Error(
          'No se pudieron cargar los datos del usuario. Verifica tu conexión e intenta de nuevo.'
        );
      }

      const { userData } = resultado;

      // Verificar si el usuario está activo (campo opcional)
      if (userData.isActive === false) {
        await signOut(auth);
        throw new Error('Usuario inactivo. Contacta al administrador.');
      }

      // Verificar dispositivo
      const { blocked, deviceInfo } = await checkDeviceAuthorization(
        userData,
        userCredential.user.uid
      );

      if (blocked) {
        setState(prev => ({
          ...prev,
          user: userCredential.user,
          userData,
          isAuthenticated: false,
          loading: false,
          error: null,
          deviceBlocked: true,
          deviceInfo: deviceInfo
            ? { deviceId: deviceInfo.deviceId, label: deviceInfo.label }
            : null,
        }));
        return;
      }

      saveDesktopVersion(userCredential.user.uid);

      setState(prev => ({
        ...prev,
        user: userCredential.user,
        userData,
        isAuthenticated: true,
        loading: false,
        error: null,
        deviceBlocked: false,
        deviceInfo: null,
      }));
    } catch (error: unknown) {
      const mensaje =
        error instanceof Error && error.message
          ? error.message
          : 'Error al iniciar sesión';
      setState(prev => ({
        ...prev,
        loading: false,
        error: mensaje,
      }));
      throw error;
    }
  };

  // Logout
  const logout = async (): Promise<void> => {
    try {
      if (import.meta.env.DEV && import.meta.env.VITE_AUTH_LOCAL === 'true') {
        obtenerAuthLocal().cerrarSesion();
        setState({
          user: null,
          userData: null,
          loading: false,
          error: null,
          isAuthenticated: false,
          deviceBlocked: false,
          deviceInfo: null,
        });
        return;
      }

      await signOut(auth);
      setState({
        user: null,
        userData: null,
        loading: false,
        error: null,
        isAuthenticated: false,
        deviceBlocked: false,
        deviceInfo: null,
      });
    } catch (error: unknown) {
      const mensaje =
        error instanceof Error && error.message
          ? error.message
          : 'Error al cerrar sesión';
      setState(prev => ({
        ...prev,
        error: mensaje,
      }));
    }
  };

  // Limpiar error
  const clearError = (): void => {
    setState(prev => ({ ...prev, error: null }));
  };

  // Verificar si tiene permiso para un módulo específico.
  // La regla vive en utils/permissions para que el menú lateral y el guardia de
  // rutas usen exactamente la misma: manda MODULOS_DESKTOP.
  const hasPermission = (moduleKey: string): boolean => {
    return canUserAccessModule(state.userData, moduleKey);
  };

  // Verificar si puede acceder a un módulo
  const canAccessModule = (moduleKey: string): boolean => {
    if (!state.isAuthenticated) return false;

    return hasPermission(moduleKey);
  };

  // Obtener módulos disponibles para el usuario
  const getAvailableModules = (): string[] => {
    if (!state.userData) return [];

    return DESKTOP_MODULES
      .filter(module => canAccessModule(module.key))
      .map(module => module.key);
  };

  // Verificar si es admin
  const isAdmin = (): boolean => {
    return state.userData?.ROL === ROLES.ADMIN || isSuperAdmin();
  };

  // Verificar si es super admin
  const isSuperAdmin = (): boolean => {
    return state.userData?.ROL === ROLES.SUPER_ADMIN;
  };

  // Monitorear cambios de autenticación
  useEffect(() => {
    if (import.meta.env.DEV && import.meta.env.VITE_AUTH_LOCAL === 'true') {
      const usuarioLocal = obtenerAuthLocal().restaurarSesion();
      if (usuarioLocal) {
        setState(prev => ({
          ...prev,
          user: usuarioLocal as unknown as User,
          userData: crearUserDataLocal(usuarioLocal),
          isAuthenticated: true,
          loading: false,
          deviceBlocked: false,
          deviceInfo: null,
        }));
      } else {
        setState({
          user: null,
          userData: null,
          loading: false,
          error: null,
          isAuthenticated: false,
          deviceBlocked: false,
          deviceInfo: null,
        });
      }
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        const resultado = await fetchUserData(user);

        if (resultado.status === 'not_found') {
          await signOut(auth);
          setState({
            user: null,
            userData: null,
            loading: false,
            error: 'Usuario no encontrado en la base de datos',
            isAuthenticated: false,
            deviceBlocked: false,
            deviceInfo: null,
          });
          return;
        }

        if (resultado.status === 'error') {
          setState(prev => ({
            ...prev,
            user,
            loading: false,
            error:
              'No se pudo verificar tu perfil por un problema de conexión. Intenta de nuevo.',
          }));
          return;
        }

        const { userData } = resultado;

        if (userData.isActive === false) {
          await signOut(auth);
          setState({
            user: null,
            userData: null,
            loading: false,
            error: 'Usuario inactivo. Contacta al administrador.',
            isAuthenticated: false,
            deviceBlocked: false,
            deviceInfo: null,
          });
          return;
        }

        if (userData.DEVICE_PROTECTION_ENABLED) {
          const { blocked, deviceInfo } = await checkDeviceAuthorization(
            userData,
            user.uid
          );
          if (blocked) {
            setState(prev => ({
              ...prev,
              user,
              userData,
              isAuthenticated: false,
              loading: false,
              deviceBlocked: true,
              deviceInfo: deviceInfo
                ? { deviceId: deviceInfo.deviceId, label: deviceInfo.label }
                : null,
            }));
            return;
          }
        }

        saveDesktopVersion(user.uid);

        setState(prev => ({
          ...prev,
          user,
          userData,
          isAuthenticated: true,
          loading: false,
          error: null,
          deviceBlocked: false,
          deviceInfo: null,
        }));
      } else {
        setState({
          user: null,
          userData: null,
          loading: false,
          error: null,
          isAuthenticated: false,
          deviceBlocked: false,
          deviceInfo: null,
        });
      }
    });

    return () => unsubscribe();
  }, []);

  // Listener: vigilar cambios de autorización de dispositivo en tiempo real
  useEffect(() => {
    if (import.meta.env.DEV && import.meta.env.VITE_AUTH_LOCAL === 'true') return;
    if (!state.user) return;

    let currentDeviceId: string | null = state.deviceInfo?.deviceId ?? null;

    // Obtener el deviceId si aún no lo tenemos (usuario ya autenticado)
    const setup = async () => {
      if (!currentDeviceId) {
        const device = await getDeviceFingerprint();
        currentDeviceId = device.deviceId;
      }

      const unsub = onSnapshot(doc(db, USERS_COLLECTION, state.user!.uid), (snap) => {
        if (!snap.exists() || !currentDeviceId) return;
        const data = snap.data();

        // Si la protección está desactivada, asegurar acceso
        if (!data.DEVICE_PROTECTION_ENABLED) {
          setState(prev => {
            if (prev.deviceBlocked) {
              return {
                ...prev,
                userData: { ...data, ID: snap.id } as UserData,
                isAuthenticated: true,
                deviceBlocked: false,
              };
            }
            return prev;
          });
          return;
        }

        const authorized = data.AUTHORIZED_DEVICES ?? [];
        const isAuthorized = authorized.some(
          (d: { deviceId: string }) => d.deviceId === currentDeviceId
        );

        setState(prev => {
          // Dispositivo aprobado -> desbloquear
          if (isAuthorized && prev.deviceBlocked) {
            return {
              ...prev,
              userData: { ...data, ID: snap.id } as UserData,
              isAuthenticated: true,
              deviceBlocked: false,
              deviceInfo: null,
            };
          }
          // Dispositivo revocado -> bloquear
          if (!isAuthorized && prev.isAuthenticated && data.DEVICE_PROTECTION_ENABLED) {
            return {
              ...prev,
              userData: { ...data, ID: snap.id } as UserData,
              isAuthenticated: false,
              deviceBlocked: true,
              deviceInfo: { deviceId: currentDeviceId!, label: prev.deviceInfo?.label ?? 'Este dispositivo' },
            };
          }
          return prev;
        });
      });

      return unsub;
    };

    let unsubFn: (() => void) | undefined;
    setup().then(unsub => { unsubFn = unsub; });

    return () => { unsubFn?.(); };
  }, [state.user?.uid]);

  const contextValue: AuthContextType = {
    ...state,
    login,
    logout,
    clearError,
    hasPermission,
    canAccessModule,
    getAvailableModules,
    isAdmin,
    isSuperAdmin,
  };

  return (
    <AuthContext.Provider value={contextValue}>
      {children}
    </AuthContext.Provider>
  );
};