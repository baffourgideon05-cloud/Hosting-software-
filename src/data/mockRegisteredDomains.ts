import { RegisteredDomain } from '../types';

/**
 * INITIAL_REGISTERED_DOMAINS
 * 
 * Clean state: All demo/mock domains created during development have been removed.
 * Only genuine domains that have undergone verified completed payments are stored
 * and displayed in customer dashboards and the administration infrastructure registry.
 */
export const INITIAL_REGISTERED_DOMAINS: RegisteredDomain[] = [];
