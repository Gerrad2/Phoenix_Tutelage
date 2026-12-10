/**
 * Hero
 *
 * The first screen. On phones: text first, then the photo below it.
 * On laptops: text on the left, photo on the right.
 */

import Image from 'next/image';
import Link from 'next/link';
import { Icon, ICONS } from '../ui/icon';
import { HOME } from '../../content/home';

export function Hero() {
    const { hero } = HOME;

    return (
        <div className="grid items-center gap-10 md:grid-cols-2">
            {/* Text column. On phones it sits first, because it is what the visitor reads first. */}
            <div>
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-brand-yellow">{hero.eyebrow}</p>

                <h1 className="mt-4 text-4xl font-extrabold leading-[1.05] sm:text-5xl lg:text-6xl">
                    {hero.headline.lead}
                    {/* block: puts the accent words on their own line, in yellow. */}
                    <span className="block text-brand-yellow">{hero.headline.accent}</span>
                </h1>

                <p className="mt-5 max-w-md text-lg text-blue-100">{hero.body}</p>

                {/* Two buttons. They wrap onto two lines on very small phones. */}
                <div className="mt-8 flex flex-wrap gap-4">
                    <Link
                        href={hero.primary.href}
                        className="inline-flex min-h-12 items-center gap-2 rounded-full bg-brand-yellow px-7 font-bold text-brand-ink hover:brightness-110"
                    >
                        {hero.primary.label}
                        <Icon d={ICONS.arrow} className="h-5 w-5" />
                    </Link>

                    <Link
                        href={hero.secondary.href}
                        className="inline-flex min-h-12 items-center gap-2 rounded-full border-2 border-white px-7 font-bold hover:bg-white hover:text-brand-ink"
                    >
                        <Icon d={ICONS.circlePlay} className="h-5 w-5" />
                        {hero.secondary.label}
                    </Link>
                </div>
            </div>

            {/* Photo. The box has a fixed shape (aspect-[4/3] on phones, 4/5 on laptops), and the
          image fills it with object-cover, so the photo is cropped, not stretched. */}
            <div className="relative aspect-[4/3] overflow-hidden rounded-[2rem] shadow-2xl md:aspect-[4/5]">
                <Image
                    src="/home/hero.jpg"
                    alt={hero.photoAlt}
                    fill
                    priority                       // load first: this is the first thing visitors see
                    sizes="(min-width: 768px) 45vw, 100vw"  // tells the browser how wide the photo is shown
                    className="object-cover object-[70%_30%]"
                />
            </div>
        </div>
    );
}