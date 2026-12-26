import { Controller, Get, Header, Inject } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { AppConfig } from './answers.ts';
import { ZAnswer } from './common/zod.ts';
import { Public } from './identity/auth.ts';
import { Settings } from './platform-settings.ts';

@ApiTags('App')
@Public()
@Controller('app-config')
export class AppConfigController {
  constructor(@Inject(Settings) private readonly settings: Settings) {}
  @ApiOperation({ summary: 'Asked when the app starts: the oldest version that still works, and notices to show. Staff change both in Operations, Settings' })
  @ZAnswer(AppConfig) @Header('cache-control', 'public, max-age=60') @Get() read() { return this.settings.get('app'); }
}
