const REQUIRED_FIELDS = [
  "nombre",
  "apellido",
  "email",
  "password",
  "fechaNacimiento",
  "telefono",
];

const MAX_NAME_LENGTH = 100;
const MAX_EMAIL_LENGTH = 254;
const MIN_PASSWORD_LENGTH = 15;
const MAX_PASSWORD_LENGTH = 128;
const MAX_PHONE_LENGTH = 30;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TIME_ZONE = "America/Argentina/Buenos_Aires";

const isPlainObject = (value) =>
  value !== null && typeof value === "object" && !Array.isArray(value);

const isFilledString = (value) =>
  typeof value === "string" && value.trim() !== "";

const tooLong = (label, length, max) =>
  length > max ? `${label} no puede superar los ${max} caracteres` : null;

const todayInBuenosAires = (now) => {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("es-AR", {
      timeZone: TIME_ZONE,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    })
      .formatToParts(now)
      .map(({ type, value }) => [type, value]),
  );

  return `${parts.year}-${parts.month}-${parts.day}`;
};

function validateEmail(email) {
  return (
    tooLong("El correo", email.length, MAX_EMAIL_LENGTH) ??
    (EMAIL_PATTERN.test(email)
      ? null
      : "El correo debe tener un formato válido")
  );
}

function validatePassword(password) {
  // Array.from cuenta caracteres Unicode, no unidades UTF-16
  const length = Array.from(password).length;

  if (length < MIN_PASSWORD_LENGTH) {
    return `La contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres`;
  }

  return tooLong("La contraseña", length, MAX_PASSWORD_LENGTH);
}

function validateBirthDate(fechaNacimiento, now) {
  if (!DATE_PATTERN.test(fechaNacimiento)) {
    return "La fecha de nacimiento debe tener el formato AAAA-MM-DD";
  }

  const birthDate = new Date(`${fechaNacimiento}T00:00:00.000Z`);
  const isRealDate =
    !Number.isNaN(birthDate.getTime()) &&
    birthDate.getUTCFullYear() >= 1 &&
    birthDate.toISOString().slice(0, 10) === fechaNacimiento;

  if (!isRealDate) {
    return "La fecha de nacimiento no es válida";
  }

  // Comparar strings AAAA-MM-DD equivale a comparar fechas
  if (fechaNacimiento > todayInBuenosAires(now)) {
    return "La fecha de nacimiento no puede ser futura";
  }

  return null;
}

/**
 * Valida los datos de registro.
 * @returns {string | null} mensaje de error, o null si los datos son válidos.
 */
export function validateRegistracion(data, now = new Date()) {
  if (!isPlainObject(data)) {
    return "Los datos del registro deben ser un objeto JSON";
  }

  const missingField = REQUIRED_FIELDS.find(
    (field) => !isFilledString(data[field]),
  );
  if (missingField) {
    return `El campo ${missingField} es obligatorio y debe ser texto`;
  }

  return (
    tooLong("El nombre", data.nombre.trim().length, MAX_NAME_LENGTH) ??
    tooLong("El apellido", data.apellido.trim().length, MAX_NAME_LENGTH) ??
    validateEmail(data.email.trim()) ??
    validatePassword(data.password) ??
    tooLong("El teléfono", data.telefono.trim().length, MAX_PHONE_LENGTH) ??
    validateBirthDate(data.fechaNacimiento, now)
  );
}
