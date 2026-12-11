import crypto from 'crypto';

export const generateTicketCode = () => {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randomPart = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `TKT-${datePart}-${randomPart}`;
};
