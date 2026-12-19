// ============================================
// PHOENIX TUTELAGE
// SIGNUP DTO
// ============================================

// These are the account types users can select
// when creating an account.
//
// We only allow students and tutors to register
// through the public signup page.
export type SignupAccountType = 'student' | 'tutor';


// This interface describes the information
// the frontend must send when a user signs up.
export interface SignupDto {

    // The user's full name
    fullName: string;

    // The user's email address
    email: string;

    // The password they want to use
    password: string;

    // The user's date of birth
    // We receive this as a string from the frontend.
    // Example: "2005-06-15"
    dateOfBirth: string;

    // Whether the user is registering as a student or tutor
    accountType: SignupAccountType;
}