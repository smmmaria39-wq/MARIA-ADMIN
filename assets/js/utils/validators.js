export const isEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value ?? '').trim());
export const isRequired = (value) => String(value ?? '').trim().length > 0;
export const isPositiveNumber = (value) => Number.isFinite(Number(value)) && Number(value) > 0;
export const isNonNegativeNumber = (value) => Number.isFinite(Number(value)) && Number(value) >= 0;
export const isUrl = (value) => { try { const u = new URL(value); return ['http:', 'https:'].includes(u.protocol); } catch { return false; } };
export const isId = (value) => isRequired(value) && /^[\w.-]{1,160}$/.test(String(value));
export function validateForm(form) {
  if (!form) return { valid: false, errors: ['Form not found'] };
  const errors = [];
  for (const field of form.querySelectorAll('[required]')) {
    const valid = field.type === 'checkbox' ? field.checked : isRequired(field.value);
    field.setAttribute('aria-invalid', valid ? 'false' : 'true');
    if (!valid) errors.push(field.dataset.label || field.name || field.id || 'Required field');
  }
  return { valid: errors.length === 0, errors };
}
