// import { TranslateLoader, TranslationObject } from '@ngx-translate/core';
// import { HttpClient } from '@angular/common/http';
// import { catchError, forkJoin, map, Observable, of } from 'rxjs';

// /** Gom nhiều JSON i18n theo namespace; dùng HTTP cache. */
// export class MultiTranslateHttpLoader implements TranslateLoader {
//   constructor(
//     private http: HttpClient,
//     private urlsFactory: (lang: string) => string[],
//   ) {}

//   getTranslation(lang: string): Observable<TranslationObject> {
//     const urls = this.urlsFactory(lang);
//     const getNamespace = (url: string): string => {
//       const cleanUrl = url.split('?')[0];
//       return cleanUrl.split('/').pop()?.replace('.json', '') || '';
//     };
//     const requests = urls.map((url) =>
//       this.http.get<Record<string, unknown>>(url).pipe(
//         map((content) => ({ [getNamespace(url)]: content })),
//         catchError(() => of({ [getNamespace(url)]: {} })),
//       ),
//     );

//     return forkJoin(requests).pipe(
//       map((parts) => Object.assign({}, ...parts) as TranslationObject),
//     );
//   }
// }

// export const I18N_FILES = ['common', 'shared', 'validation', 'errors', 'auth', 'sidebar', 'admin', 'approval', 'user', 'session', 'notification', 'emailLog', 'notificationLog', 'subjectCatalog', 'showcase', 'teaching', 'grades', 'learning', 'job'];

// export const I18N_LANGUAGES = [
//   { code: 'en', translateKey: 'common.language.en', flag: 'united-states.svg' },
//   { code: 'vi', translateKey: 'common.language.vi', flag: 'vietnam.svg' },
// ];
