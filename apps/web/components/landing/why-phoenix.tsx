/**
 * WhyPhoenix
 *
 * The closing band: the reasons on the left and the call to action on the right.
 * On phones the call to action comes after the reasons.
 */

import Link from 'next/link';
import { Icon, ICONS } from '../ui/icon';
import { HOME } from '../../content/home';
import { SectionHeading } from './band';

export function WhyPhoenix() {
    return (
        // Phones: one column. Laptops: two columns, with the reasons on the left.
        <div className="grid gap-10 md:grid-cols-2 md:items-center">
            <div>
                <SectionHeading kicker={HOME.why.kicker} title={HOME.why.title} dark />

                <ul className="mt-8 space-y-4">
                    {HOME.why.reasons.map((reason) => (
                        <li key={reason} className="flex items-start gap-3 text-blue-50">
                            {/* The tick. Green reads as "yes" at a glance. */}
                            <Icon d={ICONS.check} className="mt-0.5 h-5 w-5 shrink-0 text-green-400" />
                            {reason}
                        </li>
                    ))}
                </ul>
            </div>

            {/* The call to action card. A slightly lighter navy so it stands out from the band. */}
            <div className="rounded-3xl bg-brand-royal p-8 shadow-2xl">
                <h3 className="text-2xl font-extrabold">{HOME.closing.title}</h3>
                <p className="mt-3 text-blue-100">{HOME.closing.text}</p>
                <Link
                    href={HOME.closing.cta.href}
                    className="mt-6 inline-flex min-h-12 items-center gap-2 rounded-full bg-brand-yellow px-7 font-bold text-brand-ink hover:brightness-110"
                >
                    {HOME.closing.cta.label}
                    <Icon d={ICONS.arrow} className="h-5 w-5" />
                </Link>
            </div>
        </div>
    );
}