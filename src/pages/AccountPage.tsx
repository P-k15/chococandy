import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ToastNotice, type ToastNoticeData } from '@/components';
import { ROUTES } from '@/config/routes';
import { useAuth } from '@/context';
import { addressesApi, isApiError } from '@/services/api';
import type { AddressInputPayload, ApiAddress } from '@/types';

type AccountTab = 'profile' | 'orders' | 'addresses' | 'password';

/**
 * Render email address with natural break opportunities (<wbr>) at '@' and '.'
 * to prevent awkward mid-word breaks while ensuring zero overflow on narrow containers.
 */
function renderFormattedEmail(email: string | null | undefined) {
  if (!email) return null;
  const atIndex = email.indexOf('@');
  if (atIndex === -1) {
    return email;
  }
  const username = email.slice(0, atIndex);
  const domain = email.slice(atIndex + 1);
  const domainParts = domain.split('.');

  return (
    <span className="profile-email-container">
      <span className="profile-email-user">{username}</span>
      <wbr />
      <span className="profile-email-domain-group">
        <span className="profile-email-at">@</span>
        {domainParts.map((part, idx) => (
          <span key={idx} style={{ display: 'inline' }}>
            {idx > 0 && '.'}
            {idx > 0 && <wbr />}
            <span className="profile-email-domain-part">{part}</span>
          </span>
        ))}
      </span>
    </span>
  );
}

export function AccountPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, updateProfile, refreshProfile, changePassword, logout } = useAuth();

  const activeTab = (searchParams.get('tab') as AccountTab) || 'profile';

  const setTab = (tab: AccountTab) => {
    setSearchParams({ tab });
  };

  // Toast notices
  const [toast, setToast] = useState<ToastNoticeData | null>(null);

  // Profile Edit State
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [firstName, setFirstName] = useState(user?.first_name ?? '');
  const [lastName, setLastName] = useState(user?.last_name ?? '');
  const [phoneNumber, setPhoneNumber] = useState(user?.phone_number ?? '');
  const [dateOfBirth, setDateOfBirth] = useState(user?.date_of_birth ?? '');
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [isRefreshingProfile, setIsRefreshingProfile] = useState(false);
  const [profileErrors, setProfileErrors] = useState<Record<string, string>>({});

  // Addresses State
  const [addresses, setAddresses] = useState<readonly ApiAddress[]>([]);
  const [isLoadingAddresses, setIsLoadingAddresses] = useState(false);
  const [isAddingAddress, setIsAddingAddress] = useState(false);
  const [isSavingAddress, setIsSavingAddress] = useState(false);
  const [addressForm, setAddressForm] = useState<AddressInputPayload>({
    full_name: user?.name ?? '',
    phone_number: user?.phone_number ?? '',
    address_line_1: '',
    address_line_2: '',
    landmark: '',
    city: 'Davangere',
    state: 'Karnataka',
    pincode: '577002',
    address_type: 'home',
    is_default: false,
  });
  const [addressErrors, setAddressErrors] = useState<Record<string, string>>({});

  // Change Password State
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newPasswordConfirm, setNewPasswordConfirm] = useState('');
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [passwordErrors, setPasswordErrors] = useState<Record<string, string>>({});

  // Logout state
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  useEffect(() => {
    document.title = 'My Account - CHOCOCANDY ದಾವಣಗೆರೆ';
  }, []);

  useEffect(() => {
    if (user) {
      setFirstName(user.first_name);
      setLastName(user.last_name);
      setPhoneNumber(user.phone_number ?? '');
      setDateOfBirth(user.date_of_birth ?? '');
      setAddressForm((prev) => ({
        ...prev,
        full_name: prev.full_name || user.name,
        phone_number: prev.phone_number || (user.phone_number ?? ''),
      }));
    }
  }, [user]);

  // Load addresses when addresses tab is opened or on mount
  const loadAddresses = async () => {
    setIsLoadingAddresses(true);
    try {
      const data = await addressesApi.list();
      setAddresses(data);
    } catch (err) {
      if (isApiError(err)) {
        setToast({ kind: 'danger', message: err.message });
      }
    } finally {
      setIsLoadingAddresses(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'addresses') {
      void loadAddresses();
    }
  }, [activeTab]);

  // Handle Profile Save
  const handleProfileSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setProfileErrors({});
    const errors: Record<string, string> = {};
    if (!firstName.trim()) errors.firstName = 'First name is required.';
    if (!lastName.trim()) errors.lastName = 'Last name is required.';

    if (Object.keys(errors).length > 0) {
      setProfileErrors(errors);
      return;
    }

    setIsSavingProfile(true);
    try {
      const result = await updateProfile({
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        phone_number: phoneNumber.trim() || null,
        date_of_birth: dateOfBirth.trim() || null,
      });

      if (result.success) {
        setIsEditingProfile(false);
        setToast({ kind: 'success', message: 'Profile updated successfully.' });
      } else {
        if (result.fieldErrors) setProfileErrors(result.fieldErrors);
        setToast({ kind: 'danger', message: result.message });
      }
    } finally {
      setIsSavingProfile(false);
    }
  };

  // Handle Profile Refresh
  const handleRefreshProfile = async () => {
    setIsRefreshingProfile(true);
    try {
      const res = await refreshProfile();
      if (res.success) {
        setToast({ kind: 'success', message: 'Profile synced with server.' });
      } else {
        setToast({ kind: 'danger', message: res.message });
      }
    } finally {
      setIsRefreshingProfile(false);
    }
  };

  // Handle Address Submit
  const handleAddressSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setAddressErrors({});
    const errors: Record<string, string> = {};
    if (!addressForm.full_name.trim()) errors.full_name = 'Full name is required.';
    if (!addressForm.phone_number.trim()) errors.phone_number = 'Phone number is required.';
    if (!addressForm.address_line_1.trim()) errors.address_line_1 = 'Address line 1 is required.';
    if (!addressForm.city.trim()) errors.city = 'City is required.';
    if (!addressForm.pincode.trim()) errors.pincode = 'Pincode is required.';

    if (Object.keys(errors).length > 0) {
      setAddressErrors(errors);
      return;
    }

    setIsSavingAddress(true);
    try {
      await addressesApi.create(addressForm);
      setIsAddingAddress(false);
      setToast({ kind: 'success', message: 'Address saved successfully.' });
      // Reset form
      setAddressForm({
        full_name: user?.name ?? '',
        phone_number: user?.phone_number ?? '',
        address_line_1: '',
        address_line_2: '',
        landmark: '',
        city: 'Davangere',
        state: 'Karnataka',
        pincode: '577002',
        address_type: 'home',
        is_default: false,
      });
      await loadAddresses();
    } catch (err) {
      if (isApiError(err)) {
        setToast({ kind: 'danger', message: err.message });
      } else {
        setToast({ kind: 'danger', message: 'Failed to save address.' });
      }
    } finally {
      setIsSavingAddress(false);
    }
  };

  const handleSetDefaultAddress = async (id: string) => {
    try {
      await addressesApi.setDefault(id);
      setToast({ kind: 'success', message: 'Default address updated.' });
      await loadAddresses();
    } catch (err) {
      if (isApiError(err)) {
        setToast({ kind: 'danger', message: err.message });
      }
    }
  };

  const handleDeleteAddress = async (id: string) => {
    if (!window.confirm('Are you sure you want to delete this address?')) return;
    try {
      await addressesApi.remove(id);
      setToast({ kind: 'success', message: 'Address deleted successfully.' });
      await loadAddresses();
    } catch (err) {
      if (isApiError(err)) {
        setToast({ kind: 'danger', message: err.message });
      }
    }
  };

  // Handle Change Password Submit
  const handlePasswordSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setPasswordErrors({});
    const errors: Record<string, string> = {};
    if (!currentPassword) errors.currentPassword = 'Enter your current password.';
    if (!newPassword) errors.newPassword = 'Enter your new password.';
    if (newPassword.length < 8) errors.newPassword = 'Password must be at least 8 characters.';
    if (newPassword !== newPasswordConfirm) {
      errors.newPasswordConfirm = 'New passwords do not match.';
    }

    if (Object.keys(errors).length > 0) {
      setPasswordErrors(errors);
      return;
    }

    setIsChangingPassword(true);
    try {
      const res = await changePassword({
        current_password: currentPassword,
        new_password: newPassword,
        new_password_confirm: newPasswordConfirm,
      });

      if (res.success) {
        setCurrentPassword('');
        setNewPassword('');
        setNewPasswordConfirm('');
        setToast({ kind: 'success', message: 'Password changed successfully.' });
      } else {
        if (res.fieldErrors) setPasswordErrors(res.fieldErrors);
        setToast({ kind: 'danger', message: res.message });
      }
    } finally {
      setIsChangingPassword(false);
    }
  };

  // Handle Logout
  const handleLogout = async () => {
    if (!window.confirm('Are you sure you want to log out of your account?')) return;
    setIsLoggingOut(true);
    try {
      await logout();
      navigate(ROUTES.HOME, { replace: true });
    } finally {
      setIsLoggingOut(false);
    }
  };

  const isStaff = user?.role === 'staff' || user?.role === 'admin';
  const fullName = `${user?.first_name ?? ''} ${user?.last_name ?? ''}`.trim();

  return (
    <div className="account-page-container">
      <ToastNotice notice={toast} onDismiss={() => setToast(null)} />

      {/* Account Hero Banner */}
      <section className="account-hero-card" aria-label="Account Summary">
        {/* Top section: Profile avatar, Customer name, Staff/Vendor badge */}
        <div className="account-hero-top">
          <div className="account-hero-avatar">
            {fullName ? fullName[0].toUpperCase() : <i className="fas fa-user" aria-hidden="true" />}
          </div>
          <div className="account-hero-identity">
            <h1 className="account-hero-title">
              {fullName || (isStaff ? 'Operations Staff' : 'Customer Account')}
            </h1>
            <span className={`account-role-badge ${isStaff ? 'role-staff' : 'role-customer'}`}>
              {isStaff ? 'Staff / Vendor' : 'Customer'}
            </span>
          </div>
        </div>

        {/* Middle section: Email address, Phone number */}
        <div className="account-hero-middle">
          <div className="account-hero-contact-item">
            <i className="fas fa-envelope" aria-hidden="true" />
            <span className="account-hero-email">{user?.email}</span>
          </div>
          {user?.phone_number && (
            <div className="account-hero-contact-item">
              <i className="fas fa-phone" aria-hidden="true" />
              <span className="account-hero-phone">{user.phone_number}</span>
            </div>
          )}
        </div>

        {/* Bottom section: Admin Console, Logout */}
        <div className="account-hero-bottom">
          {isStaff && (
            <Link
              to={ROUTES.ADMIN_OVERVIEW}
              className="btn btn-admin-hero"
            >
              <i className="fas fa-sliders-h" aria-hidden="true" />
              <span>Admin Console</span>
            </Link>
          )}
          <button
            type="button"
            className="btn btn-outline-light btn-logout-hero"
            onClick={handleLogout}
            disabled={isLoggingOut}
          >
            <i className="fas fa-sign-out-alt" aria-hidden="true" />
            <span>{isLoggingOut ? 'Logging out...' : 'Logout'}</span>
          </button>
        </div>
      </section>

      {/* Main Account Navigation Tabs & Panels */}
      <div className="account-main-layout">
        {/* Navigation Sidebar */}
        <aside className="account-nav-sidebar">
          <nav className="account-nav-menu" aria-label="Account navigation">
            <button
              type="button"
              className={`account-nav-btn ${activeTab === 'profile' ? 'active' : ''}`}
              onClick={() => setTab('profile')}
            >
              <i className="fas fa-user-circle" aria-hidden="true" />
              <span>My Profile</span>
            </button>

            <Link
              to={ROUTES.ORDERS}
              className="account-nav-link"
            >
              <i className="fas fa-receipt" aria-hidden="true" />
              <span>My Orders</span>
              <i className="fas fa-external-link-alt account-external-icon" aria-hidden="true" />
            </Link>

            <button
              type="button"
              className={`account-nav-btn ${activeTab === 'addresses' ? 'active' : ''}`}
              onClick={() => setTab('addresses')}
            >
              <i className="fas fa-map-marker-alt" aria-hidden="true" />
              <span>My Addresses</span>
            </button>

            <button
              type="button"
              className={`account-nav-btn ${activeTab === 'password' ? 'active' : ''}`}
              onClick={() => setTab('password')}
            >
              <i className="fas fa-key" aria-hidden="true" />
              <span>Change Password</span>
            </button>

            <hr className="account-nav-divider" />

            <button
              type="button"
              onClick={handleLogout}
              disabled={isLoggingOut}
              className="account-nav-btn account-logout-btn"
            >
              <i className="fas fa-sign-out-alt" aria-hidden="true" />
              <span>{isLoggingOut ? 'Logging out...' : 'Logout'}</span>
            </button>
          </nav>
        </aside>

        {/* Tab Content Panels */}
        <main className="account-content-area">
          {/* TAB 1: MY PROFILE */}
          {activeTab === 'profile' && (
            <div className="account-panel-card">
              <div className="account-panel-header">
                <div className="account-panel-header-text">
                  <h2 className="account-panel-title">
                    My Profile
                  </h2>
                  <p className="account-panel-subtitle">
                    Manage your personal details and account preferences
                  </p>
                </div>
                <div className="account-panel-header-actions">
                  <button
                    type="button"
                    className="btn btn-outline-secondary account-action-btn"
                    onClick={handleRefreshProfile}
                    disabled={isRefreshingProfile}
                    title="Refresh profile from backend"
                  >
                    <i className={`fas fa-sync-alt ${isRefreshingProfile ? 'fa-spin' : ''}`} style={{ marginRight: '0.35rem' }} />
                    <span>Refresh</span>
                  </button>
                  <button
                    id="editProfileBtn"
                    type="button"
                    className="btn btn-brand-gradient account-action-btn"
                    onClick={() => setIsEditingProfile((prev) => !prev)}
                  >
                    <i className={`fas fa-${isEditingProfile ? 'times' : 'edit'}`} style={{ marginRight: '0.35rem' }} />
                    <span>{isEditingProfile ? 'Cancel' : 'Edit Profile'}</span>
                  </button>
                </div>
              </div>

              {!isEditingProfile ? (
                /* Read-only Profile Information View */
                <div className="profile-details-grid">
                  <div className="profile-detail-card">
                    <span className="profile-detail-label">
                      Full Name
                    </span>
                    <p className="profile-detail-value">
                      {fullName ? (
                        fullName
                      ) : (
                        <em style={{ color: '#9CA3AF', fontWeight: 500 }}>Not provided</em>
                      )}
                    </p>
                  </div>

                  <div className="profile-detail-card">
                    <span className="profile-detail-label">
                      Email Address
                    </span>
                    <p className="profile-detail-value profile-detail-email" title={user?.email}>
                      {renderFormattedEmail(user?.email)}
                    </p>
                    <span className="profile-badge-verified">
                      ✓ Verified
                    </span>
                  </div>

                  <div className="profile-detail-card">
                    <span className="profile-detail-label">
                      Phone Number
                    </span>
                    <p className="profile-detail-value">
                      {user?.phone_number ? (
                        user.phone_number
                      ) : (
                        <em style={{ color: '#9CA3AF', fontWeight: 500 }}>Not provided</em>
                      )}
                    </p>
                  </div>

                  <div className="profile-detail-card">
                    <span className="profile-detail-label">
                      Date of Birth
                    </span>
                    <p className="profile-detail-value">
                      {user?.date_of_birth ? (
                        user.date_of_birth
                      ) : (
                        <em style={{ color: '#9CA3AF', fontWeight: 500 }}>Not provided</em>
                      )}
                    </p>
                  </div>

                  <div className="profile-detail-card">
                    <span className="profile-detail-label">
                      Store Location
                    </span>
                    <p className="profile-detail-value">
                      📍 Davangere, Karnataka
                    </p>
                  </div>

                  <div className="profile-detail-card">
                    <span className="profile-detail-label">
                      Account Role
                    </span>
                    <p className="profile-detail-value">
                      {user?.role?.toUpperCase()}
                    </p>
                  </div>
                </div>
              ) : (
                /* Edit Profile Form */
                <form onSubmit={handleProfileSubmit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', width: '100%', minWidth: 0 }}>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 220px), 1fr))', gap: '1.25rem', width: '100%', minWidth: 0 }}>
                    <div className="form-group" style={{ minWidth: 0 }}>
                      <label htmlFor="profileFirstName" style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: '#374151', marginBottom: '0.35rem' }}>
                        First Name *
                      </label>
                      <input
                        id="profileFirstName"
                        type="text"
                        className={`form-control ${profileErrors.firstName || profileErrors.first_name ? 'is-invalid' : ''}`}
                        value={firstName}
                        onChange={(e) => setFirstName(e.target.value)}
                        required
                        style={{ width: '100%', padding: '0.65rem 0.85rem', borderRadius: '6px', border: '1px solid #D1D5DB', boxSizing: 'border-box' }}
                      />
                      {(profileErrors.firstName || profileErrors.first_name) && (
                        <div style={{ color: '#DC2626', fontSize: '0.8rem', marginTop: '0.25rem' }}>
                          {profileErrors.firstName || profileErrors.first_name}
                        </div>
                      )}
                    </div>

                    <div className="form-group" style={{ minWidth: 0 }}>
                      <label htmlFor="profileLastName" style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: '#374151', marginBottom: '0.35rem' }}>
                        Last Name *
                      </label>
                      <input
                        id="profileLastName"
                        type="text"
                        className={`form-control ${profileErrors.lastName || profileErrors.last_name ? 'is-invalid' : ''}`}
                        value={lastName}
                        onChange={(e) => setLastName(e.target.value)}
                        required
                        style={{ width: '100%', padding: '0.65rem 0.85rem', borderRadius: '6px', border: '1px solid #D1D5DB', boxSizing: 'border-box' }}
                      />
                      {(profileErrors.lastName || profileErrors.last_name) && (
                        <div style={{ color: '#DC2626', fontSize: '0.8rem', marginTop: '0.25rem' }}>
                          {profileErrors.lastName || profileErrors.last_name}
                        </div>
                      )}
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 220px), 1fr))', gap: '1.25rem', width: '100%', minWidth: 0 }}>
                    <div className="form-group" style={{ minWidth: 0 }}>
                      <label htmlFor="profilePhone" style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: '#374151', marginBottom: '0.35rem' }}>
                        Phone Number
                      </label>
                      <input
                        id="profilePhone"
                        type="tel"
                        className="form-control"
                        placeholder="e.g. 9876543210"
                        value={phoneNumber}
                        onChange={(e) => setPhoneNumber(e.target.value)}
                        style={{ width: '100%', padding: '0.65rem 0.85rem', borderRadius: '6px', border: '1px solid #D1D5DB', boxSizing: 'border-box' }}
                      />
                    </div>

                    <div className="form-group" style={{ minWidth: 0 }}>
                      <label htmlFor="profileDob" style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: '#374151', marginBottom: '0.35rem' }}>
                        Date of Birth
                      </label>
                      <input
                        id="profileDob"
                        type="date"
                        className="form-control"
                        value={dateOfBirth}
                        onChange={(e) => setDateOfBirth(e.target.value)}
                        style={{ width: '100%', padding: '0.65rem 0.85rem', borderRadius: '6px', border: '1px solid #D1D5DB', boxSizing: 'border-box' }}
                      />
                    </div>
                  </div>

                  <div className="account-form-actions">
                    <button
                      id="saveProfileBtn"
                      type="submit"
                      className="btn btn-brand-gradient"
                      disabled={isSavingProfile}
                      style={{ padding: '0.65rem 1.5rem', fontWeight: 700 }}
                    >
                      {isSavingProfile ? 'Saving Changes...' : 'Save Profile Changes'}
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline-secondary"
                      onClick={() => setIsEditingProfile(false)}
                      style={{ padding: '0.65rem 1.25rem' }}
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          {/* TAB 2: MY ADDRESSES */}
          {activeTab === 'addresses' && (
            <div className="account-panel-card">
              <div className="account-panel-header">
                <div className="account-panel-header-text">
                  <h2 className="account-panel-title">
                    Saved Delivery Addresses
                  </h2>
                  <p className="account-panel-subtitle">
                    Manage delivery addresses for seamless checkout in Davangere
                  </p>
                </div>
                <div className="account-panel-header-actions">
                  <button
                    type="button"
                    className="btn btn-brand-gradient account-action-btn"
                    onClick={() => setIsAddingAddress((prev) => !prev)}
                  >
                    <i className={`fas fa-${isAddingAddress ? 'times' : 'plus'}`} style={{ marginRight: '0.35rem' }} />
                    <span>{isAddingAddress ? 'Cancel' : 'Add New Address'}</span>
                  </button>
                </div>
              </div>

              {/* Add Address Form */}
              {isAddingAddress && (
                <form
                  onSubmit={handleAddressSubmit}
                  style={{
                    background: '#FAF5EE',
                    padding: '1.5rem',
                    borderRadius: '8px',
                    border: '1px solid #F59E0B',
                    marginBottom: '1.5rem',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '1rem',
                  }}
                >
                  <h3 style={{ margin: '0 0 0.5rem', fontSize: '1.1rem', color: '#2A084E', fontWeight: 700 }}>
                    Enter New Delivery Address
                  </h3>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.25rem' }}>
                        Full Name *
                      </label>
                      <input
                        type="text"
                        className="form-control"
                        value={addressForm.full_name}
                        onChange={(e) => setAddressForm({ ...addressForm, full_name: e.target.value })}
                        required
                        style={{ width: '100%', padding: '0.55rem', borderRadius: '4px', border: '1px solid #D1D5DB' }}
                      />
                      {addressErrors.full_name && <span style={{ color: '#DC2626', fontSize: '0.75rem' }}>{addressErrors.full_name}</span>}
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.25rem' }}>
                        Phone Number *
                      </label>
                      <input
                        type="tel"
                        className="form-control"
                        value={addressForm.phone_number}
                        onChange={(e) => setAddressForm({ ...addressForm, phone_number: e.target.value })}
                        required
                        style={{ width: '100%', padding: '0.55rem', borderRadius: '4px', border: '1px solid #D1D5DB' }}
                      />
                      {addressErrors.phone_number && <span style={{ color: '#DC2626', fontSize: '0.75rem' }}>{addressErrors.phone_number}</span>}
                    </div>
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.25rem' }}>
                      Address Line 1 (House No, Building, Street) *
                    </label>
                    <input
                      type="text"
                      className="form-control"
                      value={addressForm.address_line_1}
                      onChange={(e) => setAddressForm({ ...addressForm, address_line_1: e.target.value })}
                      required
                      style={{ width: '100%', padding: '0.55rem', borderRadius: '4px', border: '1px solid #D1D5DB' }}
                    />
                    {addressErrors.address_line_1 && <span style={{ color: '#DC2626', fontSize: '0.75rem' }}>{addressErrors.address_line_1}</span>}
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.25rem' }}>
                      Address Line 2 (Area, Colony, Sector)
                    </label>
                    <input
                      type="text"
                      className="form-control"
                      value={addressForm.address_line_2 ?? ''}
                      onChange={(e) => setAddressForm({ ...addressForm, address_line_2: e.target.value })}
                      style={{ width: '100%', padding: '0.55rem', borderRadius: '4px', border: '1px solid #D1D5DB' }}
                    />
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '1rem' }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.25rem' }}>
                        City *
                      </label>
                      <input
                        type="text"
                        className="form-control"
                        value={addressForm.city}
                        onChange={(e) => setAddressForm({ ...addressForm, city: e.target.value })}
                        required
                        style={{ width: '100%', padding: '0.55rem', borderRadius: '4px', border: '1px solid #D1D5DB' }}
                      />
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.25rem' }}>
                        State *
                      </label>
                      <input
                        type="text"
                        className="form-control"
                        value={addressForm.state}
                        onChange={(e) => setAddressForm({ ...addressForm, state: e.target.value })}
                        required
                        style={{ width: '100%', padding: '0.55rem', borderRadius: '4px', border: '1px solid #D1D5DB' }}
                      />
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.25rem' }}>
                        Pincode *
                      </label>
                      <input
                        type="text"
                        className="form-control"
                        value={addressForm.pincode}
                        onChange={(e) => setAddressForm({ ...addressForm, pincode: e.target.value })}
                        required
                        style={{ width: '100%', padding: '0.55rem', borderRadius: '4px', border: '1px solid #D1D5DB' }}
                      />
                      {addressErrors.pincode && <span style={{ color: '#DC2626', fontSize: '0.75rem' }}>{addressErrors.pincode}</span>}
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.25rem' }}>
                        Type
                      </label>
                      <select
                        className="form-control"
                        value={addressForm.address_type}
                        onChange={(e) => setAddressForm({ ...addressForm, address_type: e.target.value as 'home' | 'work' | 'other' })}
                        style={{ width: '100%', padding: '0.55rem', borderRadius: '4px', border: '1px solid #D1D5DB' }}
                      >
                        <option value="home">Home</option>
                        <option value="work">Work / Office</option>
                        <option value="other">Other</option>
                      </select>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '0.25rem' }}>
                    <input
                      type="checkbox"
                      id="isDefaultAddr"
                      checked={addressForm.is_default}
                      onChange={(e) => setAddressForm({ ...addressForm, is_default: e.target.checked })}
                    />
                    <label htmlFor="isDefaultAddr" style={{ fontSize: '0.85rem', color: '#374151', cursor: 'pointer' }}>
                      Set as default delivery address
                    </label>
                  </div>

                  <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.5rem' }}>
                    <button
                      type="submit"
                      className="btn btn-brand-gradient"
                      disabled={isSavingAddress}
                      style={{ padding: '0.6rem 1.25rem', fontWeight: 700 }}
                    >
                      {isSavingAddress ? 'Saving...' : 'Save Address'}
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline-secondary"
                      onClick={() => setIsAddingAddress(false)}
                      style={{ padding: '0.6rem 1rem' }}
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}

              {/* Address List */}
              {isLoadingAddresses ? (
                <div style={{ textAlign: 'center', padding: '2rem', color: '#6B7280' }}>
                  <i className="fas fa-spinner fa-spin" style={{ fontSize: '1.5rem', marginBottom: '0.5rem' }} />
                  <p>Loading your saved addresses...</p>
                </div>
              ) : addresses.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '2.5rem', background: '#FAF5EE', borderRadius: '8px' }}>
                  <i className="fas fa-map-marked-alt" style={{ fontSize: '2.5rem', color: '#B37D14', marginBottom: '0.75rem' }} />
                  <h3 style={{ margin: '0 0 0.5rem', color: '#2A084E' }}>No Saved Addresses Found</h3>
                  <p style={{ margin: '0 0 1rem', color: '#6B7280', fontSize: '0.9rem' }}>
                    Add your delivery address in Davangere for faster checkout.
                  </p>
                  <button
                    type="button"
                    className="btn btn-brand-gradient"
                    onClick={() => setIsAddingAddress(true)}
                  >
                    Add Your First Address
                  </button>
                </div>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1.25rem' }}>
                  {addresses.map((addr) => (
                    <div
                      key={addr.id}
                      style={{
                        padding: '1.25rem',
                        borderRadius: '8px',
                        border: addr.is_default ? '2px solid #F59E0B' : '1px solid #E5E7EB',
                        background: addr.is_default ? '#FFFDF8' : '#ffffff',
                        position: 'relative',
                        boxShadow: '0 2px 8px rgba(0,0,0,0.04)',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                        <span
                          style={{
                            fontSize: '0.75rem',
                            fontWeight: 700,
                            padding: '0.2rem 0.6rem',
                            borderRadius: '12px',
                            background: '#FAF4FE',
                            color: '#3E0E6D',
                            textTransform: 'uppercase',
                          }}
                        >
                          {addr.address_type}
                        </span>
                        {addr.is_default && (
                          <span
                            style={{
                              fontSize: '0.75rem',
                              fontWeight: 700,
                              padding: '0.2rem 0.6rem',
                              borderRadius: '12px',
                              background: '#FEF3C7',
                              color: '#92400E',
                            }}
                          >
                            ★ Default
                          </span>
                        )}
                      </div>

                      <h4 style={{ margin: '0 0 0.25rem', fontSize: '1.05rem', fontWeight: 700, color: '#2A084E' }}>
                        {addr.full_name}
                      </h4>
                      <p style={{ margin: '0 0 0.5rem', fontSize: '0.85rem', color: '#6B7280' }}>
                        <i className="fas fa-phone" style={{ marginRight: '0.35rem', color: '#B37D14' }} />
                        {addr.phone_number}
                      </p>
                      <p style={{ margin: '0 0 1rem', fontSize: '0.9rem', color: '#374151', lineHeight: 1.4 }}>
                        {addr.address_line_1}
                        {addr.address_line_2 ? `, ${addr.address_line_2}` : ''}
                        <br />
                        {addr.landmark ? `Landmark: ${addr.landmark}, ` : ''}
                        {addr.city}, {addr.state} - {addr.pincode}
                      </p>

                      <div style={{ display: 'flex', gap: '0.5rem', borderTop: '1px solid #F3F4F6', paddingTop: '0.75rem' }}>
                        {!addr.is_default && (
                          <button
                            type="button"
                            className="btn btn-outline-secondary"
                            onClick={() => handleSetDefaultAddress(addr.id)}
                            style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem' }}
                          >
                            Set Default
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn btn-outline-danger"
                          onClick={() => handleDeleteAddress(addr.id)}
                          style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem', marginLeft: 'auto' }}
                        >
                          <i className="fas fa-trash-alt" style={{ marginRight: '0.25rem' }} />
                          Delete
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: CHANGE PASSWORD */}
          {activeTab === 'password' && (
            <div className="account-panel-card">
              <div
                style={{
                  marginBottom: '1.5rem',
                  borderBottom: '1px solid rgba(0,0,0,0.08)',
                  paddingBottom: '1rem',
                }}
              >
                <h2 style={{ margin: 0, fontSize: '1.4rem', fontWeight: 800, color: '#2A084E' }}>
                  Change Account Password
                </h2>
                <p style={{ margin: '0.25rem 0 0', color: '#6B7280', fontSize: '0.9rem' }}>
                  Update your login password to keep your account safe
                </p>
              </div>

              <form onSubmit={handlePasswordSubmit} noValidate style={{ maxWidth: '480px', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                {/* Current Password */}
                <div className="form-group">
                  <label htmlFor="currPassword" style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: '#374151', marginBottom: '0.35rem' }}>
                    Current Password *
                  </label>
                  <div style={{ position: 'relative' }}>
                    <input
                      id="currPassword"
                      type={showCurrentPassword ? 'text' : 'password'}
                      className={`form-control ${passwordErrors.currentPassword ? 'is-invalid' : ''}`}
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      required
                      style={{ width: '100%', padding: '0.65rem 2.65rem 0.65rem 0.85rem', borderRadius: '6px', border: '1px solid #D1D5DB' }}
                    />
                    <button
                      type="button"
                      className="auth-password-toggle"
                      onClick={() => setShowCurrentPassword((prev) => !prev)}
                      aria-label={showCurrentPassword ? 'Hide current password' : 'Show current password'}
                      tabIndex={-1}
                      style={{
                        position: 'absolute',
                        right: '0.75rem',
                        top: '50%',
                        transform: 'translateY(-50%)',
                        background: 'none',
                        border: 'none',
                        cursor: 'pointer',
                        color: '#6B7280',
                      }}
                    >
                      <i className={`fas fa-${showCurrentPassword ? 'eye-slash' : 'eye'}`} aria-hidden="true" />
                    </button>
                  </div>
                  {passwordErrors.currentPassword && <div style={{ color: '#DC2626', fontSize: '0.8rem', marginTop: '0.25rem' }}>{passwordErrors.currentPassword}</div>}
                </div>

                {/* New Password */}
                <div className="form-group">
                  <label htmlFor="accountNewPassword" style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: '#374151', marginBottom: '0.35rem' }}>
                    New Password *
                  </label>
                  <div style={{ position: 'relative' }}>
                    <input
                      id="accountNewPassword"
                      type={showNewPassword ? 'text' : 'password'}
                      className={`form-control ${passwordErrors.newPassword ? 'is-invalid' : ''}`}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="At least 8 characters"
                      required
                      style={{ width: '100%', padding: '0.65rem 2.65rem 0.65rem 0.85rem', borderRadius: '6px', border: '1px solid #D1D5DB' }}
                    />
                    <button
                      type="button"
                      className="auth-password-toggle"
                      onClick={() => setShowNewPassword((prev) => !prev)}
                      aria-label={showNewPassword ? 'Hide new password' : 'Show new password'}
                      tabIndex={-1}
                      style={{
                        position: 'absolute',
                        right: '0.75rem',
                        top: '50%',
                        transform: 'translateY(-50%)',
                        background: 'none',
                        border: 'none',
                        cursor: 'pointer',
                        color: '#6B7280',
                      }}
                    >
                      <i className={`fas fa-${showNewPassword ? 'eye-slash' : 'eye'}`} aria-hidden="true" />
                    </button>
                  </div>
                  {passwordErrors.newPassword && <div style={{ color: '#DC2626', fontSize: '0.8rem', marginTop: '0.25rem' }}>{passwordErrors.newPassword}</div>}
                </div>

                {/* Confirm New Password */}
                <div className="form-group">
                  <label htmlFor="accountConfirmPassword" style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: '#374151', marginBottom: '0.35rem' }}>
                    Confirm New Password *
                  </label>
                  <div style={{ position: 'relative' }}>
                    <input
                      id="accountConfirmPassword"
                      type={showConfirmPassword ? 'text' : 'password'}
                      className={`form-control ${passwordErrors.newPasswordConfirm ? 'is-invalid' : ''}`}
                      value={newPasswordConfirm}
                      onChange={(e) => setNewPasswordConfirm(e.target.value)}
                      required
                      style={{ width: '100%', padding: '0.65rem 2.65rem 0.65rem 0.85rem', borderRadius: '6px', border: '1px solid #D1D5DB' }}
                    />
                    <button
                      type="button"
                      className="auth-password-toggle"
                      onClick={() => setShowConfirmPassword((prev) => !prev)}
                      aria-label={showConfirmPassword ? 'Hide confirmed password' : 'Show confirmed password'}
                      tabIndex={-1}
                      style={{
                        position: 'absolute',
                        right: '0.75rem',
                        top: '50%',
                        transform: 'translateY(-50%)',
                        background: 'none',
                        border: 'none',
                        cursor: 'pointer',
                        color: '#6B7280',
                      }}
                    >
                      <i className={`fas fa-${showConfirmPassword ? 'eye-slash' : 'eye'}`} aria-hidden="true" />
                    </button>
                  </div>
                  {passwordErrors.newPasswordConfirm && <div style={{ color: '#DC2626', fontSize: '0.8rem', marginTop: '0.25rem' }}>{passwordErrors.newPasswordConfirm}</div>}
                </div>

                <button
                  type="submit"
                  className="btn btn-brand-gradient"
                  disabled={isChangingPassword}
                  style={{ padding: '0.75rem 1.5rem', fontWeight: 700, marginTop: '0.5rem' }}
                >
                  {isChangingPassword ? 'Updating Password...' : 'Update Password'}
                </button>
              </form>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

export default AccountPage;
