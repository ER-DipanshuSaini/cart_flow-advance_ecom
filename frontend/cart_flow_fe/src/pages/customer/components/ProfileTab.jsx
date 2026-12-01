import React from 'react';
import { Camera, CheckCircle2 } from 'lucide-react';
import { Badge, Button, Card, Input } from '../../../components/ui';

export default function ProfileTab({
  customer,
  profileForm,
  setProfileForm,
  profileErrors = {},
  setProfileErrors,
  defaultAddress,
  savingProfile = false,
  uploadingPhoto = false,
  onProfilePicChange,
  onRemoveProfilePic,
  onSaveProfile,
  onManageAddresses,
}) {
  const clearFieldError = (field) => {
    if (profileErrors?.[field] && setProfileErrors) {
      setProfileErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  return (
    <div className="cf-cust-tab-panel">
      <div className="cf-panel-header">
        <div>
          <h2 className="cf-panel-title">Personal Information</h2>
          <p className="cf-panel-subtitle">
            Update your profile photo, name, and phone number. Your registered email cannot be changed.
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <Badge variant={customer?.status === 'Active' ? 'completed' : 'warning'}>
            {customer?.status || 'Active'}
          </Badge>
          {customer?.joined && (
            <span style={{ fontSize: '0.8rem', color: 'var(--cf-text-muted)' }}>
              Member since {customer.joined}
            </span>
          )}
        </div>
      </div>

      <form onSubmit={onSaveProfile} className="cf-measurements-form">
        {/* Profile Picture Uploader */}
        <div className="cf-profile-pic-row">
          <div className="cf-profile-pic-preview">
            {profileForm.profilePic ? (
              <img src={profileForm.profilePic} alt="Profile" />
            ) : (
              <span>
                {customer?.avatar ||
                  profileForm.firstName?.charAt(0)?.toUpperCase() ||
                  'U'}
              </span>
            )}
          </div>
          <div className="cf-profile-pic-controls">
            <h4>Profile Photo</h4>
            <p>JPG, PNG or WebP up to 2 MB</p>
            <div className="cf-profile-pic-btns">
              <label
                className="cf-upload-photo-btn"
                style={uploadingPhoto ? { opacity: 0.6, pointerEvents: 'none' } : undefined}
              >
                <Camera size={14} />
                <span>{uploadingPhoto ? 'Uploading...' : 'Upload Photo'}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={onProfilePicChange}
                  disabled={uploadingPhoto}
                  hidden
                />
              </label>
              {profileForm.profilePic && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={uploadingPhoto}
                  onClick={onRemoveProfilePic}
                >
                  Remove
                </Button>
              )}
            </div>
          </div>
        </div>

        <div className="cf-form-row-2">
          <Input
            label="First Name *"
            value={profileForm.firstName}
            error={profileErrors?.firstName}
            onChange={(e) => {
              clearFieldError('firstName');
              setProfileForm({ ...profileForm, firstName: e.target.value });
            }}
            placeholder="Enter your first name"
          />
          <Input
            label="Last Name"
            value={profileForm.lastName}
            error={profileErrors?.lastName}
            onChange={(e) => {
              clearFieldError('lastName');
              setProfileForm({ ...profileForm, lastName: e.target.value });
            }}
            placeholder="Enter your last name"
          />
        </div>

        <div className="cf-form-row-2">
          <Input
            label="Phone Number"
            type="tel"
            value={profileForm.phone}
            error={profileErrors?.phone}
            onChange={(e) => {
              clearFieldError('phone');
              setProfileForm({ ...profileForm, phone: e.target.value });
            }}
            placeholder="+91 98765 43210"
          />
          <Input
            label="Email Address (Fixed)"
            type="email"
            value={customer?.email || ''}
            readOnly
            disabled
          />
        </div>

        <div className="cf-form-actions-bar">
          <Button type="submit" variant="primary" loading={savingProfile} icon={CheckCircle2}>
            Save Changes
          </Button>
        </div>
      </form>

      {/* Default Shipping Preview using shared Card */}
      <Card className="cf-cust-profile-summary-card">
        <Card.Header
          title="Default Delivery Address"
          subtitle="Used automatically as your primary address during checkout."
          action={
            <Button variant="outline" size="sm" onClick={onManageAddresses}>
              Manage Addresses
            </Button>
          }
        />
        <Card.Body>
          {defaultAddress ? (
            <div className="cf-cust-summary-addr">
              <strong>
                {defaultAddress.name} ({defaultAddress.label})
              </strong>
              <span>
                {defaultAddress.address}
                {defaultAddress.landmark ? `, ${defaultAddress.landmark}` : ''},{' '}
                {defaultAddress.city}, {defaultAddress.state} - {defaultAddress.postalCode}
              </span>
            </div>
          ) : (
            <p className="cf-cust-summary-empty">
              No default address saved yet. Add one in Saved Addresses.
            </p>
          )}
        </Card.Body>
      </Card>
    </div>
  );
}
