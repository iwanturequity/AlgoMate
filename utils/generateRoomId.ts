import { v4 as uuidv4 } from 'uuid';

export function generateRoomId(): string {
  // Generate a unique ID
  const fullUuid = uuidv4();
 
  // Take the first 8 characters for a shorter, friendlier ID
  // This is still sufficiently random for our use case
  return fullUuid.substring(0, 8);
} 