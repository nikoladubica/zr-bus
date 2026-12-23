import { Injectable, Inject } from '@nestjs/common';
import { Repository } from 'typeorm';
import { Lines } from 'src/lines/lines.entity';
import { LINES_REPOSITORY } from 'src/utils/constants';
import { SuburbanService } from 'src/suburban/suburban.service';

@Injectable()
export class SitemapService {
    constructor(
        @Inject(LINES_REPOSITORY)
        private linesRepository: Repository<Lines>,
        private suburbanService: SuburbanService,
    ) {}

    async buildXml(): Promise<string> {
        const siteUrl = process.env.SITE_URL ?? 'https://zrbus.ddns.net';
        const today = new Date().toISOString().slice(0, 10);

        const lines = await this.linesRepository.find();

        const staticUrls = [
            `${siteUrl}/`,
            `${siteUrl}/planer`,
            `${siteUrl}/linije`,
            `${siteUrl}/vodic`,
            `${siteUrl}/o-nama`,
            `${siteUrl}/red-voznje`,
            `${siteUrl}/prigradski`,
            `${siteUrl}/autobus/novi-sad-zrenjanin`,
            `${siteUrl}/autobus/zrenjanin-novi-sad`,
            `${siteUrl}/autobus/beograd-zrenjanin`,
            `${siteUrl}/autobus/kikinda-zrenjanin`,
        ];

        const cityLines = lines.filter(
            (line) => (line.category ?? 'city') === 'city',
        );
        const numberUrls = [
            ...new Set(
                cityLines
                    .filter((line) => line.number != null)
                    .map((line) => String(line.number).toLowerCase()),
            ),
        ].map((number) => `${siteUrl}/linije/${number}`);
        const lineUrls = cityLines.map(
            (line) => `${siteUrl}/red-voznje/${line.id}`,
        );

        const villageUrls = (await this.suburbanService.listVillages()).map(
            (village) => `${siteUrl}/prigradski/${village.slug}`,
        );

        const allUrls = [
            ...staticUrls,
            ...numberUrls,
            ...lineUrls,
            ...villageUrls,
        ];

        const urlEntries = allUrls
            .map(
                (url) =>
                    `  <url>\n    <loc>${url}</loc>\n    <lastmod>${today}</lastmod>\n  </url>`,
            )
            .join('\n');

        return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urlEntries}\n</urlset>`;
    }
}
