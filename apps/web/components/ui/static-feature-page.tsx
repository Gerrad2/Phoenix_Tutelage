import Link from "next/link";

type StaticFeaturePageProps = {
  eyebrow: string;
  title: string;
  description: string;
  actionHref?: string;
  actionLabel?: string;
  items: { title: string; detail: string; meta: string }[];
};

export function StaticFeaturePage({ eyebrow, title, description, actionHref = "/dashboard", actionLabel = "Back to dashboard", items }: StaticFeaturePageProps) {
  return <div className="screen-page"><header className="page-heading"><div><span className="eyebrow">{eyebrow}</span><h1>{title}</h1><p>{description}</p></div><Link className="button button-outline" href={actionHref}>{actionLabel} <span>↗</span></Link></header><div className="static-feature-list">{items.map((item,index)=><article className="static-feature-item" key={item.title}><span className="number-tag">{String(index+1).padStart(2,"0")}</span><div><h2>{item.title}</h2><p>{item.detail}</p></div><span className="feature-meta">{item.meta}</span></article>)}</div></div>;
}
