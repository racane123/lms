export const STUDENT_EMAIL_DOMAIN = "student.invalid";

// 3–30 chars, letters/digits/._-, starting and ending with a letter or digit, no "..".
const PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{1,28}[A-Za-z0-9]$/;

export const normalizeStudentId = (raw: string) => raw.trim().toLowerCase();
export const isValidStudentId = (id: string) => PATTERN.test(id) && !id.includes("..");

export const studentEmail = (id: string) => `${normalizeStudentId(id)}@${STUDENT_EMAIL_DOMAIN}`;
export const isStudentEmail = (email: string) => email.toLowerCase().endsWith(`@${STUDENT_EMAIL_DOMAIN}`);

/** Show people the student ID instead of the internal placeholder address. */
export const displayEmail = (email: string) =>
  isStudentEmail(email) ? email.slice(0, email.lastIndexOf("@")) : email;

/** What someone typed in the login box → the address used to sign in. */
export function loginToEmail(input: string): string {
  const v = input.trim();
  return v.includes("@") ? v : studentEmail(v);
}
