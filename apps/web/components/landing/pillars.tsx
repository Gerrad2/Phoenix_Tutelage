/**
 * Pillars
 *
 * The features grid. One column on phones, two on tablets, three on laptops.
 * Each card is marked "Coming soon" until the feature is built.
 */

import { Icon, ICONS } from '../ui/icon';
import { HOME } from '../../content/home';
import { SectionHeading } from './band';

export function Pillars() {
    return (
        <>
            <SectionHeading kicker={HOME.pillars.kicker} title={HOME.pillars.title} />

            <ul className="mt-10 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {HOME.pillars.items.map((item) => (
                    <li key={item.title} className="flex gap-4 rounded-3xl bg-brand-sky p-6">
                        {/* The icon badge. Uses the brand blue so each card matches the palette. */}
                        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-brand-blue text-white">
                            <Icon d={ICONS[item.icon]} />
                        </span>

                        <div>
                            <div className="flex flex-wrap items-center gap-2">
                                <h3 className="font-bold">{item.title}</h3>
                                {/* Shown only for features that are not built yet. */}
                                {item.comingSoon && (
                                    <span className="rounded-full bg-brand-yellow px-2 py-0.5 text-[10px] font-bold uppercase text-brand-ink">
                                        Coming soon
                                    </span>
                                )}
                            </div>
                            <p className="mt-1 text-sm text-slate-600">{item.text}</p>
                        </div>
                    </li>
                ))}
            </ul>
        </>
    );
}