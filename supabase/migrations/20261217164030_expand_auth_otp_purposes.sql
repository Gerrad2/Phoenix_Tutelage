-- ============================================
-- PHOENIX TUTELAGE
-- EXPAND AUTHENTICATION OTP PURPOSES
-- ============================================

ALTER TABLE public.auth_otp_codes
DROP CONSTRAINT IF EXISTS auth_otp_codes_purpose_check;

ALTER TABLE public.auth_otp_codes
ADD CONSTRAINT auth_otp_codes_purpose_check
CHECK (
    purpose IN (
        'phone_verify',
        'login_mfa',
        'password_reset',
        'password_change',
        'email_verify',
        'email_change',
        'mfa_setup',
        'mfa_disable'
    )
);

-- Preserve the existing 60-second OTP lifetime.
ALTER TABLE public.auth_otp_codes
DROP CONSTRAINT IF EXISTS auth_otp_codes_expiry_window;

ALTER TABLE public.auth_otp_codes
ADD CONSTRAINT auth_otp_codes_expiry_window
CHECK (
    expires_at <= created_at + INTERVAL '60 seconds'
);