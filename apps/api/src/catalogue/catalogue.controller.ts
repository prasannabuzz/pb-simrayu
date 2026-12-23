import { Controller, Get, Header, Inject, Param } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { ZQuery } from '../common/zod.ts';
import { Public } from '../identity/auth.ts';
import { Catalogue } from './catalogue.service.ts';

const list = z.object({ kind: z.enum(['country', 'region', 'global']).optional(), search: z.string().max(80).optional() });
const search = z.object({ search: z.string().max(80).optional() });

@ApiTags('Catalogue')
@Public()
@Controller()
export class CatalogueController {
  constructor(@Inject(Catalogue) private readonly catalogue: Catalogue) {}
  @ApiOperation({ summary: 'Destinations with something on sale. Prices are in paisa and cents' })
  @Header('cache-control', 'public, max-age=60') @Get('destinations') destinations(@ZQuery(list) q: z.infer<typeof list>) { return this.catalogue.destinations(q); }
  @Header('cache-control', 'public, max-age=60') @Get('destinations/:slug') destination(@Param('slug') slug: string) { return this.catalogue.destination(slug); }
  @Header('cache-control', 'public, max-age=60') @Get('packages/:slug') package(@Param('slug') slug: string) { return this.catalogue.package(slug); }
  @ApiOperation({ summary: 'Phones we know about. A phone that is not listed is unknown, not unsupported' })
  @Header('cache-control', 'public, max-age=3600') @Get('devices') devices(@ZQuery(search) q: z.infer<typeof search>) { return this.catalogue.devices(q.search); }
}
