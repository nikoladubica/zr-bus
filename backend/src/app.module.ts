import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { ConfigModule } from '@nestjs/config';

// Table Modules
import { LinesModule } from './lines/lines.module';
import { LocationsModule } from './locations/locations.module';
import { LinesLocationsModule } from './lines-locations/lines-locations.module';
import { LinesLocationsDeparturesModule } from './lines-locations-departures/lines-locations-departures.module';
import { LinesRoutesModule } from './lines-routes/lines-routes.module';
import { UsersModule } from './users/users.module';
import { AuthModule } from './auth/auth.module';
import { SurveyModule } from './survey/survey.module';
import { SitemapModule } from './sitemap/sitemap.module';
import { TimetableModule } from './timetable/timetable.module';
import { OsmModule } from './osm/osm.module';
import { SuburbanModule } from './suburban/suburban.module';
import { PushModule } from './push/push.module';
import { LogsModule } from './app-logs/logs.module';
import { VisitsModule } from './visits/visits.module';

@Module({
    imports: [
        ConfigModule.forRoot({
            isGlobal: true,
            envFilePath: '.env',
        }),
        LinesModule,
        LocationsModule,
        LinesLocationsModule,
        LinesLocationsDeparturesModule,
        LinesRoutesModule,
        UsersModule,
        AuthModule,
        SurveyModule,
        SitemapModule,
        TimetableModule,
        OsmModule,
        SuburbanModule,
        PushModule,
        LogsModule,
        VisitsModule,
    ],
    controllers: [AppController],
    providers: [AppService],
})
export class AppModule {}
