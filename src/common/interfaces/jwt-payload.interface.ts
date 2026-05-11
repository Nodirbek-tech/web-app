import { AdminRole } from '../enums/user-role.enum';

export interface JwtPayload {
  sub: string;
  email: string;
  role: AdminRole;
  iat?: number;
  exp?: number;
}
