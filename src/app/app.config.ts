import { ApplicationConfig, provideBrowserGlobalErrorListeners, LOCALE_ID } from '@angular/core';
import {  registerLocaleData } from '@angular/common';
import localeEnIN from '@angular/common/locales/en-IN';
import { provideRouter } from '@angular/router';

import { routes } from './app.routes';

// Register Indian English locale so currency:'INR' renders the Rupee symbol (₹)
registerLocaleData(localeEnIN);

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
    { provide: LOCALE_ID, useValue: 'en-IN' }
  ]
};
