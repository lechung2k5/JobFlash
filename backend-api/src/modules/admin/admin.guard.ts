import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';

export const getAdminTokenSecret = () =>
  process.env.ADMIN_API_TOKEN || 'jobflash_admin_jwt_role_admin_2026_secured_token';

@Injectable()
export class AdminGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest();
    const authHeader = String(req.headers?.authorization || '');
    const bearerToken = authHeader.startsWith('Bearer ')
      ? authHeader.slice(7).trim()
      : '';
    const headerToken = String(req.headers?.['x-admin-token'] || '').trim();
    const token = bearerToken || headerToken;

    if (!token || token !== getAdminTokenSecret()) {
      throw new UnauthorizedException('Yêu cầu quyền Quản trị viên (Admin Token không hợp lệ).');
    }

    return true;
  }
}
