import { environment } from '../../environments/environment';

/** Logo of the hospital this build is made for. */
export const BRAND_LOGO = environment.project === 'PRXHIS' ? 'logoprx.png' : environment.project === 'OAK2' ? 'oak2.png' : 'logo.png';
