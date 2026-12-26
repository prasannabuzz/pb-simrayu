import { Controller, Get, Header, Inject, Param } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import * as A from '../answers.ts';
import { ZAnswer, ZQuery } from '../common/zod.ts';
import { RateLimit } from '../common/rate-limit.ts';
import { Public } from '../identity/auth.ts';
import { Catalogue } from './catalogue.service.ts';

const list = z.object({ kind: z.enum(['country', 'region', 'global']).optional(), search: z.string().max(80).optional() });
const some = z.object({ featured: z.stringbool().optional().describe('true: only the plans staff picked') });
const search = z.object({ search: z.string().max(80).optional() });

// The website's own server asks on behalf of every visitor, from one address.
const MANY = [6000, 60] as const;

@ApiTags('Catalogue')
@Public()
@Controller()
export class CatalogueController {
  constructor(@Inject(Catalogue) private readonly catalogue: Catalogue) {}
  @ApiOperation({ summary: 'Destinations with something on sale. Prices are in paisa and cents' })
  @ZAnswer([A.ApiPlace]) @RateLimit(...MANY) @Header('cache-control', 'public, max-age=60') @Get('destinations') destinations(@ZQuery(list) q: z.infer<typeof list>) { return this.catalogue.destinations(q); }
  @ZAnswer(A.ApiPlacePage) @RateLimit(...MANY) @Header('cache-control', 'public, max-age=60') @Get('destinations/:slug') destination(@Param('slug') slug: string) { return this.catalogue.destination(slug); }
  @ApiOperation({ summary: 'Plans on sale, cheapest first, at most 100. Ask for the featured ones for a front page' })
  @ZAnswer([A.ApiPlan]) @RateLimit(...MANY) @Header('cache-control', 'public, max-age=60') @Get('packages') packages(@ZQuery(some) q: z.infer<typeof some>) { return this.catalogue.packages(q.featured); }
  @ZAnswer(A.ApiPlan) @RateLimit(...MANY) @Header('cache-control', 'public, max-age=60') @Get('packages/:slug') package(@Param('slug') slug: string) { return this.catalogue.package(slug); }
  @ApiOperation({ summary: 'Phones we know about. A phone that is not listed is unknown, not unsupported' })
  @ZAnswer([A.Device]) @RateLimit(...MANY) @Header('cache-control', 'public, max-age=3600') @Get('devices') devices(@ZQuery(search) q: z.infer<typeof search>) { return this.catalogue.devices(q.search); }
}
