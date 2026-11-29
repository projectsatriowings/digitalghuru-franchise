/**
 * Enterprise Validation Utilities for Phone Numbers and Email Addresses
 * Digital Guru Franchise Operating System
 */

// RFC 5322 standard email validation regex
const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

/**
 * Validates whether the given string is a valid email address.
 */
export function isValidEmail(email?: string | null): boolean {
  if (!email || typeof email !== 'string') return false;
  const trimmed = email.trim();
  if (trimmed.length > 254) return false;
  return EMAIL_REGEX.test(trimmed);
}

/**
 * Filters out illegal characters from phone input as the user types,
 * only allowing digits, and restricts input strictly to 10 digits.
 * If user pastes with +91 or leading 0 prefix, it intelligently extracts the 10-digit number.
 */
export function sanitizePhoneInput(input: string): string {
  if (!input) return '';
  const digits = input.replace(/\D/g, '');
  // If user pasted +91 or 91 with 12 digits, extract the 10-digit mobile number
  if (digits.length === 12 && digits.startsWith('91')) {
    return digits.slice(2, 12);
  }
  // If user pasted 0 prefix with 11 digits (e.g. 09876543210), strip the leading 0
  if (digits.length === 11 && digits.startsWith('0')) {
    return digits.slice(1, 11);
  }
  // Strictly up to 10 digits
  return digits.slice(0, 10);
}

/**
 * Validates whether the given string is a valid phone number.
 * Must be strictly a 10-digit Indian mobile number (optionally with +91, 91, or 0 prefix).
 */
export function isValidPhone(phone?: string | null): boolean {
  if (!phone || typeof phone !== 'string') return false;
  const trimmed = phone.trim();
  
  // Must not contain letters
  if (/[a-zA-Z]/.test(trimmed)) return false;

  let digits = trimmed.replace(/\D/g, '');

  if (digits.length === 12 && digits.startsWith('91')) {
    digits = digits.slice(2);
  } else if (digits.length === 11 && digits.startsWith('0')) {
    digits = digits.slice(1);
  }

  // Exactly 10 digits starting with 6, 7, 8, 9
  return digits.length === 10 && /^[6-9]\d{9}$/.test(digits);
}

/**
 * Returns detailed validation message for phone fields.
 */
export function getPhoneValidationError(phone?: string | null, required = false): string | null {
  const trimmed = (phone || '').trim();
  if (!trimmed) {
    return required ? 'Phone number is required.' : null;
  }
  if (/[a-zA-Z]/.test(trimmed)) {
    return 'Phone number cannot contain letters.';
  }
  let digits = trimmed.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    digits = digits.slice(2);
  } else if (digits.length === 11 && digits.startsWith('0')) {
    digits = digits.slice(1);
  }

  if (digits.length === 0) {
    return required ? 'Phone number is required.' : null;
  }
  if (digits.length < 10) {
    return `Please enter a valid 10-digit mobile number (${digits.length}/10 digits).`;
  }
  if (digits.length > 10) {
    return 'Phone number cannot exceed 10 digits.';
  }
  if (!/^[6-9]/.test(digits)) {
    return '10-digit mobile number must start with 6, 7, 8, or 9.';
  }
  return null;
}

/**
 * Returns detailed validation message for email fields.
 */
export function getEmailValidationError(email?: string | null, required = false): string | null {
  const trimmed = (email || '').trim();
  if (!trimmed) {
    return required ? 'Email address is required.' : null;
  }
  if (!isValidEmail(trimmed)) {
    return 'Please enter a valid email address (e.g. user@example.com).';
  }
  return null;
}

