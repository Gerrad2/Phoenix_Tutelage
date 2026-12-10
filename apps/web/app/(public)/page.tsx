/**
 * Home page
 *
 * Lists the sections in order. Each section is a Band (a full-width colour strip)
 * with a component inside it. The content comes from content/home.ts.
 *
 * The colours alternate: navy, sky, white, sky, navy. This gives each section its own
 * space, so the page reads in clear blocks on phones and on laptops.
 */

import { Band } from '../../components/landing/band';
import { Hero } from '../../components/landing/hero';
import { ExamRail } from '../../components/landing/exam-rail';
import { Journey } from '../../components/landing/journey';
import { Pillars } from '../../components/landing/pillars';
import { WhyPhoenix } from '../../components/landing/why-phoenix';

export default function HomePage() {
    return (
        <>
            {/* The first strip. Its id lets other links jump straight here. */}
            <Band tone="navy" id="top">
                <Hero />
            </Band>

            <Band tone="sky" id="exams">
                <ExamRail />
            </Band>

            <Band tone="white" id="journey">
                <Journey />
            </Band>

            <Band tone="sky" id="features">
                <Pillars />
            </Band>

            <Band tone="navy">
                <WhyPhoenix />
            </Band>
        </>
    );
}