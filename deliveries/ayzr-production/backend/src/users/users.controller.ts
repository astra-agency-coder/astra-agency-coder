import { Body, Controller, Get, Patch, Post } from '@nestjs/common';
import { UsersService } from './users.service';
import { CurrentUser } from '../common/decorators';
import { AuthUserPayload } from '../auth/jwt.strategy';
import {
  UpdateNotificationPreferencesDto,
  UpdateProfileDto,
} from './dto/users.dto';

@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('me')
  me(@CurrentUser() auth: AuthUserPayload) {
    return this.usersService.getProfile(auth.id);
  }

  @Patch('me')
  updateProfile(@CurrentUser() auth: AuthUserPayload, @Body() dto: UpdateProfileDto) {
    return this.usersService.updateProfile(auth.id, dto);
  }

  @Get('me/notification-preferences')
  getNotificationPreferences(@CurrentUser() auth: AuthUserPayload) {
    return this.usersService.getNotificationPreferences(auth.id);
  }

  @Patch('me/notification-preferences')
  updateNotificationPreferences(
    @CurrentUser() auth: AuthUserPayload,
    @Body() dto: UpdateNotificationPreferencesDto,
  ) {
    return this.usersService.updateNotificationPreferences(auth.id, dto);
  }

  @Post('me/fcm-token')
  updateFcmToken(
    @CurrentUser() auth: AuthUserPayload,
    @Body() body: { fcmToken?: string | null },
  ) {
    const token =
      body?.fcmToken === undefined || body.fcmToken === null || body.fcmToken === ''
        ? null
        : String(body.fcmToken);
    return this.usersService.updateFcmToken(auth.id, token);
  }
}
