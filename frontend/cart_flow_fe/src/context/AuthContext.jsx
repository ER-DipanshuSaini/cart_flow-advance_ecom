import React, { createContext, useContext, useState, useEffect } from 'react';
import { getStoredTokens, setStoredTokens } from '../services/api';
import {
  fetchMeApi,
  loginAdminApi,
  loginCustomerApi,
  registerCustomerApi,
  updateMeApi,
  verifyRegisterOtpApi,
} from '../services/accountsApi';

const AuthContext = createContext(null);
const inFlightMe = { customer: null, admin: null };
const lastMeAt = { customer: 0, admin: 0 };

function fetchMeOnce(scope) {
  const now = Date.now();
  if (!inFlightMe[scope] || now - lastMeAt[scope] > 2000) {
    lastMeAt[scope] = now;
    inFlightMe[scope] = fetchMeApi(scope).catch((err) => {
      inFlightMe[scope] = null;
      throw err;
    });
  }
  return inFlightMe[scope];
}

function normalizeUser(apiUser) {
  if (!apiUser) return null;
  const isAdmin = apiUser.user_type === 'admin';
  const mappedAdminRole =
    apiUser.admin_role === 'Orders & Logistics' ? 'logistics' : 'super-admin';

  return {
    id: apiUser.id,
    firstName: apiUser.first_name || '',
    lastName: apiUser.last_name || '',
    name:
      apiUser.full_name ||
      `${apiUser.first_name || ''} ${apiUser.last_name || ''}`.trim() ||
      apiUser.email,
    email: apiUser.email,
    phone: apiUser.phone || '',
    avatar:
      apiUser.avatar_initials ||
      (apiUser.email ? apiUser.email.charAt(0).toUpperCase() : 'U'),
    profilePic: apiUser.profile_pic || '',
    userType: apiUser.user_type,
    status: apiUser.status,
    role: isAdmin ? mappedAdminRole : 'customer',
    titleRole: apiUser.admin_role || '',
    joined: apiUser.created_at
      ? new Date(apiUser.created_at).toLocaleDateString('en-IN', {
        month: 'long',
        year: 'numeric',
      })
      : '',
    defaultAddress: apiUser.default_address
      ? {
        id: apiUser.default_address.id,
        label: apiUser.default_address.label || 'Home',
        name: apiUser.default_address.full_name || '',
        phone: apiUser.default_address.phone || '',
        address: apiUser.default_address.line1 || '',
        landmark: apiUser.default_address.line2 || '',
        city: apiUser.default_address.city || '',
        state: apiUser.default_address.state || '',
        postalCode: apiUser.default_address.pincode || '',
        country: apiUser.default_address.country || 'India',
        isDefault: Boolean(apiUser.default_address.is_default),
      }
      : null,
  };
}

export function AuthProvider({ children }) {
  const [customer, setCustomer] = useState(() => {
    try {
      if (!getStoredTokens('customer')?.access) return null;
      const saved = localStorage.getItem('cf_customer');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const [adminUser, setAdminUser] = useState(() => {
    try {
      if (!getStoredTokens('admin')?.access) return null;
      const saved = localStorage.getItem('cf_admin');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const isAdminPath =
    typeof window !== 'undefined' && window.location.pathname.startsWith('/admin');
  const [adminRole, setAdminRole] = useState(() => adminUser?.role || 'super-admin');
  const [authLoading, setAuthLoading] = useState(() =>
    Boolean(
      isAdminPath ? getStoredTokens('admin')?.access : getStoredTokens('customer')?.access
    )
  );

  useEffect(() => {
    let cancelled = false;
    const tasks = [];

    if (!isAdminPath && getStoredTokens('customer')?.access) {
      tasks.push(
        fetchMeOnce('customer')
          .then((res) => {
            if (cancelled) return;
            if (res?.data?.user_type === 'customer') {
              setCustomer(normalizeUser(res.data));
            } else {
              setStoredTokens('customer', null);
              setCustomer(null);
            }
          })
          .catch(() => {
            if (cancelled) return;
            setStoredTokens('customer', null);
            setCustomer(null);
          })
      );
    }

    if (isAdminPath && getStoredTokens('admin')?.access) {
      tasks.push(
        fetchMeOnce('admin')
          .then((res) => {
            if (cancelled) return;
            if (res?.data?.user_type === 'admin') {
              const normalized = normalizeUser(res.data);
              setAdminUser(normalized);
              setAdminRole(normalized.role);
            } else {
              setStoredTokens('admin', null);
              setAdminUser(null);
            }
          })
          .catch(() => {
            if (cancelled) return;
            setStoredTokens('admin', null);
            setAdminUser(null);
          })
      );
    }

    if (tasks.length > 0) {
      Promise.allSettled(tasks).finally(() => {
        if (!cancelled) setAuthLoading(false);
      });
    }

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    try {
      if (customer) {
        localStorage.setItem('cf_customer', JSON.stringify(customer));
      } else {
        localStorage.removeItem('cf_customer');
      }
    } catch {
      // storage disabled
    }
  }, [customer]);

  useEffect(() => {
    try {
      if (adminUser) {
        localStorage.setItem('cf_admin', JSON.stringify(adminUser));
      } else {
        localStorage.removeItem('cf_admin');
      }
    } catch {
      // storage disabled
    }
  }, [adminUser]);

  const loginCustomer = async (email, password) => {
    const res = await loginCustomerApi({ email, password });
    setStoredTokens('customer', res.data.tokens);
    const normalized = normalizeUser(res.data.user);
    setCustomer(normalized);
    return normalized;
  };

  const registerCustomer = async ({
    firstName,
    lastName = '',
    email,
    phone = '',
    password,
    confirmPassword,
  }) => {
    const res = await registerCustomerApi({
      first_name: firstName,
      last_name: lastName,
      email,
      phone,
      password,
      confirm_password: confirmPassword || password,
    });
    return res.data;
  };

  const verifyRegisterOtp = async ({ email, otp }) => {
    const res = await verifyRegisterOtpApi({ email, otp });
    setStoredTokens('customer', res.data.tokens);
    const normalized = normalizeUser(res.data.user);
    setCustomer(normalized);
    return normalized;
  };

  const logoutCustomer = () => {
    setStoredTokens('customer', null);
    setCustomer(null);
  };

  const updateCustomer = async (updates) => {
    const payload =
      updates instanceof FormData
        ? updates
        : {
          ...(updates.firstName !== undefined ? { first_name: updates.firstName } : {}),
          ...(updates.lastName !== undefined ? { last_name: updates.lastName } : {}),
          ...(updates.phone !== undefined ? { phone: updates.phone } : {}),
          ...(updates.profilePic === '' || updates.profilePic === null
            ? { profile_pic: null }
            : {}),
        };
    const res = await updateMeApi(payload, 'customer');
    const normalized = normalizeUser(res.data);
    setCustomer(normalized);
    return normalized;
  };

  const loginAdmin = async (email, password) => {
    const res = await loginAdminApi({ email, password });
    setStoredTokens('admin', res.data.tokens);
    const normalized = normalizeUser(res.data.user);
    setAdminUser(normalized);
    setAdminRole(normalized.role);
    return normalized;
  };

  const logoutAdmin = () => {
    setStoredTokens('admin', null);
    setAdminUser(null);
  };

  const switchAdminRole = (newRole) => {
    setAdminRole(newRole);
    if (adminUser) {
      setAdminUser((prev) => ({ ...prev, role: newRole }));
    }
  };

  return (
    <AuthContext.Provider
      value={{
        customer,
        isCustomerLoggedIn: !!customer,
        authLoading,
        loginCustomer,
        registerCustomer,
        verifyRegisterOtp,
        logoutCustomer,
        updateCustomer,
        setCustomer,

        adminUser,
        isAdminLoggedIn: !!adminUser,
        adminRole,
        loginAdmin,
        logoutAdmin,
        switchAdminRole,
        setAdminUser,

        user: customer,
        isAuthenticated: !!customer,
        logout: logoutCustomer,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
