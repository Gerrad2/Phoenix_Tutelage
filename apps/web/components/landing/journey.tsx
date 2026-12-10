/**
 * Journey
 *
 * Four steps in order. On phones they run top to bottom, joined by a line.
 * On laptops they sit in a row.
 */

import { Icon, ICONS } from '../ui/icon';
import { HOME } from '../../content/home';
import { SectionHeading } from './band';

export function Journey() {
    const { steps } = HOME.journey;
    const lastIndex = steps.length - 1;

    return (
        <>
            <SectionHeading kicker={HOME.journey.kicker} title={HOME.journey.title} />

            {/* Phones: a column with space between steps. Laptops: four columns in a row. */}
            <ol className="mt-10 space-y-8 md:grid md:grid-cols-4 md:gap-6 md:space-y-0">
                {steps.map((step, index) => (
                    <li key={step.n} className="relative flex gap-5 md:flex-col md:items-center md:text-center">
                        {/* The numbered circle. relative and z-10 keep it above the joining line. */}
                        <span className="relative z-10 grid h-14 w-14 shrink-0 place-items-center rounded-full bg-brand-blue text-lg font-extrabold text-white">
                            {step.n}
                        </span>

                        {/* The joining line from this step down to the next one. Phones only;
                it is hidden on laptops, where the steps sit side by side. */}
                        {index < lastIndex && (
                            <span aria-hidden="true" className="absolute left-7 top-14 -bottom-8 w-px bg-slate-300 md:hidden" />
                        )}

                        <div className="pb-2">
                            <h3 className="flex items-center gap-2 text-lg font-bold md:justify-center">
                                {step.title}
                            </h3>
                            <p className="mt-1 text-slate-600">{step.text}</p>
                        </div>
                    </li>
                ))}
            </ol>
        </>
    );
}