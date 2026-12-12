import { SetMetadata } from '@nestjs/common';
import { UserRole } from '@prisma/client';

export const ROLES_KEY = 'roles';

/**
 * Role guard metadata. Usable on both handlers and controller classes
 * (SetMetadata's CustomDecorator supports MethodDecorator & ClassDecorator).
 */
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);
