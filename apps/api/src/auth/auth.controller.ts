import { Controller, Get, Headers, HttpCode, NotFoundException, Post, Query, Res } from '@nestjs/common';
import type { Response } from 'express';
import { config } from '../config.js';
import { AuthService, type Outcome } from './auth.service.js';

/** The only routes that answer without a session (D-044). In env-token mode there is no sign-in. */
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  private on() {
    if (config.auth !== 'github') throw new NotFoundException('Sign-in is off: this Lens runs on its .env token');
  }

  private send(res: Response, o: Outcome) {
    res.setHeader('Set-Cookie', o.cookies);
    res.setHeader('Cache-Control', 'no-store');
    res.redirect(302, o.redirect);
  }

  @Get('login')
  login(@Query('next') next: string | undefined, @Res() res: Response) {
    this.on();
    this.send(res, this.auth.startLogin(next));
  }

  @Get('callback')
  async callback(@Headers('cookie') cookie: string | undefined, @Query() query: Record<string, unknown>, @Res() res: Response) {
    this.on();
    this.send(res, await this.auth.finishLogin(cookie, query));
  }

  /** Sign-out is a POST (JSON, same origin, D-018), so another site can't sign a person out. */
  @Post('logout')
  @HttpCode(200)
  async logout(@Headers('cookie') cookie: string | undefined, @Res() res: Response) {
    this.on();
    const o = await this.auth.logout(cookie);
    res.setHeader('Set-Cookie', o.cookies);
    res.setHeader('Cache-Control', 'no-store');
    res.json({ signedOut: true, next: o.redirect });
  }
}
