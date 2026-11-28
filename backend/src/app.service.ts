import { Injectable } from '@nestjs/common';

@Injectable()
export class AppService {
  getHealthStatus() {
    return {
      status: 'ok',
      service: 'MagIA-Control API Backend',
      version: '1.0.0',
      timestamp: new Date().toISOString(),
      branding: {
        name: 'MagIA-Control',
        slogan: 'Diseña, simula y controla el mundo real con la magia de la IA',
      },
    };
  }
}
