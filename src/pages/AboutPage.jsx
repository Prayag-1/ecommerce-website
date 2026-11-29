import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Mail } from 'lucide-react';
import brand from '../config/brand';
import { useContactSettings } from '../hooks/useContactSettings';

// About page. All text comes from store.config.json ("about"), so each store
// tells its own story without code changes.
const AboutPage = () => {
  const { contactSettings } = useContactSettings();
  const { title, intro, story, values } = brand.about;

  return (
    <div className="bg-white">
      <section className="border-b border-gray-200 bg-accent-50">
        <div className="page-wrap max-w-3xl py-14 md:py-20">
          <p className="eyebrow">About {brand.shortName}</p>
          <h1 className="mt-3 font-heading text-[2.25rem] font-bold leading-tight tracking-tight md:text-5xl">{title}</h1>
          {intro && <p className="mt-5 text-lg leading-relaxed text-gray-700">{intro}</p>}
        </div>
      </section>

      {story.length > 0 && (
        <section className="page-wrap max-w-3xl py-12 md:py-16">
          <h2 className="section-title">Our story</h2>
          <div className="mt-4 space-y-4 text-base leading-relaxed text-gray-700">
            {story.map((p, i) => <p key={i}>{p}</p>)}
          </div>
        </section>
      )}

      {values.length > 0 && (
        <section className="border-y border-gray-200 bg-gray-50">
          <div className="page-wrap py-12 md:py-16">
            <h2 className="section-title">What you can count on</h2>
            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {values.map((v, i) => (
                <div key={v.title} className="card-white">
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-primary-50 font-heading text-sm font-bold text-primary-600">
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  <h3 className="mt-4 text-base font-semibold">{v.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-gray-600">{v.text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="page-wrap max-w-3xl py-12 md:py-16">
        <h2 className="section-title">Ready when you are</h2>
        <p className="mt-2 text-gray-600">Have a look around, or get in touch if you have a question.</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link to="/products" className="btn-primary">Start shopping <ArrowRight className="h-4 w-4" /></Link>
          {contactSettings.email && (
            <a href={`mailto:${contactSettings.email}`} className="btn-outline"><Mail className="h-4 w-4" /> {contactSettings.email}</a>
          )}
        </div>
      </section>
    </div>
  );
};

export default AboutPage;
