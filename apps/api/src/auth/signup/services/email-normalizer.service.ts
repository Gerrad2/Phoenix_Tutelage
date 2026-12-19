// ============================================
// PHOENIX TUTELAGE
// EMAIL NORMALIZER SERVICE
// ============================================

import { Injectable } from '@nestjs/common';

@Injectable()
export class EmailNormalizerService {

    // This method receives an email address
    // and returns a standardized version.
    normalize(email: string): string {

        // 1. trim()
        // Removes unnecessary spaces before and after
        // the email address.
        //
        // 2. toLowerCase()
        // Converts all letters to lowercase.
        //
        // Example:
        // "  Student@Gmail.COM  "
        // becomes:
        // "student@gmail.com"

        return email.trim().toLowerCase();
    }
}