import { Module } from '@nestjs/common';
import { DatabaseModule } from 'src/database/database.module';
import { SitemapController } from './sitemap.controller';
import { SitemapService } from './sitemap.service';
import { sitemapProviders } from './sitemap.providers';
import { SuburbanModule } from 'src/suburban/suburban.module';

@Module({
    imports: [DatabaseModule, SuburbanModule],
    controllers: [SitemapController],
    providers: [SitemapService, ...sitemapProviders],
})
export class SitemapModule {}
