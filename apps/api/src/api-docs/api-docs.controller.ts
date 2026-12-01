import { Controller, Get, Res } from '@nestjs/common';
import type { Response } from 'express';
import { Public } from '../common/http/decorators';
import { ApiDocsModule } from './api-docs.module';

@Controller('docs')
export class ApiDocsController {
  @Get()
  @Public()
  serveDocs(@Res() res: Response) {
    res.redirect(302, 'swagger-ui');
  }

  @Get('json')
  @Public()
  getSpec() {
    return ApiDocsModule.doc ?? { error: 'Documentation not yet initialised' };
  }
}