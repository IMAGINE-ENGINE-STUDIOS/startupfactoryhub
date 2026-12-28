import { useState, useEffect, useMemo } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import {
  Search,
  BookOpen,
  PlayCircle,
  CheckCircle2,
  Clock,
  Zap,
  Award,
} from 'lucide-react';
import { CourseVideoDialog } from './CourseVideoDialog';
import EmbeddedCourses, { EMBEDDED_ITEM_COUNT, getEmbeddedTags, embeddedMatchCount, type EmbeddedCourseSummary } from './EmbeddedCourses';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Link } from 'react-router-dom';
import { useCourseCompletion } from '@/hooks/useCourseCompletion';
import { cn } from '@/lib/utils';

interface Course {
  id: string;
  title: string;
  instructor: string;
  description: string;
  category: string;
  level: string;
  duration: string;
  playlist_url: string;
  tags: string[];
}

const youtubeCourses: Course[] = [
  { id: '1', title: 'Y Combinator Startup School', instructor: 'Y Combinator', description: 'Comprehensive course on how to start and grow a successful startup from Y Combinator.', category: 'Entrepreneurship', level: 'Beginner', duration: '10 hours', playlist_url: 'https://www.youtube.com/playlist?list=PL5q_lef6zVkaTY_cT1k7qFNF2TidHCe-1', tags: ['Entrepreneurship', 'Getting Started', 'Fundamentals', 'Y Combinator'] },
  { id: '2', title: 'CrashCourse Business Entrepreneurship', instructor: 'CrashCourse', description: 'Engaging series covering entrepreneurship fundamentals, from idea validation to scaling.', category: 'Entrepreneurship', level: 'Beginner', duration: '8 hours', playlist_url: 'https://www.youtube.com/playlist?list=PL8dPuuaLjXtNamNKW5qlS-nKgA0on7Qze', tags: ['Entrepreneurship', 'Fundamentals', 'Idea Validation', 'Scaling'] },
  { id: '4', title: 'Financial Modeling for Startups', instructor: 'Corporate Finance Institute', description: 'Master financial modeling techniques essential for startup founders and finance teams.', category: 'Finance', level: 'Advanced', duration: '2 hours', playlist_url: 'https://www.youtube.com/watch?v=WEDIj9JBTC8', tags: ['Finance', 'Financial Modeling', 'Fundraising'] },
  { id: '5', title: 'GaryVee Marketing Masterclass', instructor: 'Gary Vaynerchuk', description: 'Comprehensive digital marketing strategies and growth hacks for early-stage startups.', category: 'Marketing', level: 'Beginner', duration: '15 hours', playlist_url: 'https://www.youtube.com/playlist?list=PLfA33-E9P7FAvnrOcgy4MvIcCXxoyjuku', tags: ['Marketing', 'Digital Marketing', 'Growth', 'Social Media'] },
  { id: '6', title: 'Startup Essentials Course', instructor: 'Expert Instructor', description: 'Essential knowledge and strategies for building successful startups.', category: 'Entrepreneurship', level: 'Beginner', duration: '2 hours', playlist_url: 'https://www.youtube.com/watch?v=oWZbWzAyHAE', tags: ['Entrepreneurship', 'Fundamentals', 'Getting Started'] },
  { id: '7', title: 'Business Growth Strategies', instructor: 'Industry Expert', description: 'Learn proven strategies to scale and grow your business effectively.', category: 'Entrepreneurship', level: 'Intermediate', duration: '1.5 hours', playlist_url: 'https://www.youtube.com/watch?v=zBUhQPPS9AY', tags: ['Growth', 'Scaling', 'Strategy'] },
  { id: '8', title: 'Advanced Startup Tactics', instructor: 'Business Leader', description: 'Advanced techniques and insights for startup success and scaling.', category: 'Entrepreneurship', level: 'Advanced', duration: '2 hours', playlist_url: 'https://www.youtube.com/watch?v=u36A-YTxiOw', tags: ['Strategy', 'Scaling', 'Growth'] },
  { id: '9', title: 'Startup Fundamentals', instructor: 'Industry Expert', description: 'Core fundamentals and principles for building successful startups.', category: 'Entrepreneurship', level: 'Beginner', duration: '1.5 hours', playlist_url: 'https://www.youtube.com/watch?v=aGPzQDfKcIU', tags: ['Entrepreneurship', 'Fundamentals', 'Getting Started'] },
  { id: '10', title: 'Business Strategy & Innovation', instructor: 'Business Expert', description: 'Strategic approaches and innovative methods for business development.', category: 'Entrepreneurship', level: 'Intermediate', duration: '2 hours', playlist_url: 'https://www.youtube.com/watch?v=ioSW__2I-B8', tags: ['Strategy', 'Innovation', 'Business Development'] },
];

const levelStyles: Record<string, string> = {
  Beginner: 'from-emerald-500/20 to-teal-500/20 text-emerald-400 border-emerald-500/30',
  Intermediate: 'from-amber-500/20 to-orange-500/20 text-amber-400 border-amber-500/30',
  Advanced: 'from-rose-500/20 to-pink-500/20 text-rose-400 border-rose-500/30',
};

export default function EducationalResources() {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTag, setSelectedTag] = useState<string>('all');
  const [selectedCourse, setSelectedCourse] = useState<Course | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [stats, setStats] = useState({ totalCompleted: 0, totalPoints: 0 });
  const { isCompleted, getStats, markCourseComplete } = useCourseCompletion();

  useEffect(() => {
    getStats().then(setStats);
  }, []);

  // ── SFH certificates (founder order 2026-12-16) ──────────────────
  const { user } = useAuth();
  const [certificates, setCertificates] = useState<any[]>([]);

  const loadCertificates = async () => {
    if (!user) return;
    const { data } = await supabase
      .from('course_certificates')
      .select('*')
      .eq('user_id', user.id)
      .order('issued_at', { ascending: false });
    if (data) setCertificates(data);
  };

  useEffect(() => {
    loadCertificates();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const handleCourseComplete = async (course: EmbeddedCourseSummary) => {
    if (!user) return;
    const { data: existing } = await supabase
      .from('course_certificates')
      .select('id')
      .eq('user_id', user.id)
      .eq('course_key', course.courseKey)
      .maybeSingle();
    if (existing) return;
    const { data: profile } = await supabase
      .from('profiles')
      .select('full_name')
      .eq('id', user.id)
      .maybeSingle();
    const memberName =
      profile?.full_name ||
      (user as any).user_metadata?.full_name ||
      user.email?.split('@')[0] ||
      'Member';
    const alphabet = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
    const rand = Array.from(crypto.getRandomValues(new Uint8Array(6)))
      .map(b => alphabet[b % alphabet.length])
      .join('');
    const { error } = await supabase.from('course_certificates').insert({
      certificate_id: `SFH-${new Date().getFullYear()}-${rand}`,
      user_id: user.id,
      member_name: memberName,
      course_key: course.courseKey,
      course_title: course.title,
      source_name: course.provider,
      lessons_completed: course.lessonsCount,
      total_hours: course.totalHours,
      xp_earned: course.lessonsCount * 50,
    });
    if (!error) loadCertificates();
  };

  const validCourses = useMemo(() => {
    const seen = new Set<string>();
    return youtubeCourses.filter(c => {
      if (!c.playlist_url || seen.has(c.playlist_url)) return false;
      seen.add(c.playlist_url);
      return true;
    });
  }, []);

  // One tag system for the whole tab (founder order 2026-12-27): every
  // course carries tags, the chips filter by tag, built-in and embedded alike.
  const tags = useMemo(
    () => [
      'all',
      ...Array.from(
        new Set([...validCourses.flatMap(c => c.tags), ...getEmbeddedTags()]),
      ).sort((a, b) => a.localeCompare(b)),
    ],
    [validCourses],
  );

  const filteredCourses = useMemo(() => {
    const q = searchQuery.toLowerCase();
    return validCourses.filter(c => {
      const matchesSearch =
        !q ||
        c.title.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q) ||
        c.instructor.toLowerCase().includes(q) ||
        c.tags.some(t => t.toLowerCase().includes(q));
      const matchesTag = selectedTag === 'all' || c.tags.includes(selectedTag);
      return matchesSearch && matchesTag;
    });
  }, [validCourses, searchQuery, selectedTag]);

  const totalCatalog = validCourses.length + EMBEDDED_ITEM_COUNT;
  const completionPct = totalCatalog
    ? Math.min(100, Math.round((stats.totalCompleted / totalCatalog) * 100))
    : 0;

  const handleCourseClick = (course: Course) => {
    setSelectedCourse(course);
    setDialogOpen(true);
  };

  return (
    <div className="space-y-5 animate-fade-in">
      {/* ── Header (slim) ────────────────────────────────────────────── */}
      <div className="space-y-2">
        <div className="flex items-end justify-between gap-3 flex-wrap">
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
            Learn. Build. <span className="bg-gradient-to-r from-primary to-emerald-400 bg-clip-text text-transparent">Launch.</span>
          </h2>
          <p className="text-xs text-muted-foreground tabular-nums">
            {totalCatalog} courses · {stats.totalCompleted} done · {stats.totalPoints} XP
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Progress value={completionPct} className="h-1.5 flex-1" />
          <span className="text-xs font-medium text-muted-foreground tabular-nums">{completionPct}%</span>
        </div>
      </div>

      {/* ── Search + tag filter chips ────────────────────────────────── */}
      <div className="space-y-3">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground h-4 w-4" />
          <Input
            placeholder="Search courses, topics, instructors…"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="pl-9 h-10 bg-background/40 border-border/50"
          />
        </div>
        <div className="flex items-center gap-2 overflow-x-auto pb-1 -mx-1 px-1">
          {tags.map(tag => {
            const active = selectedTag === tag;
            return (
              <button
                key={tag}
                onClick={() => setSelectedTag(tag)}
                className={cn(
                  'shrink-0 h-8 px-3.5 rounded-full text-xs font-medium transition-all',
                  active
                    ? 'bg-primary text-primary-foreground shadow-[0_0_18px_hsl(var(--primary)/0.45)]'
                    : 'bg-muted/40 text-muted-foreground hover:bg-muted/70 hover:text-foreground',
                )}
              >
                {tag === 'all' ? 'All' : tag}
              </button>
            );
          })}
        </div>
      </div>

      {/* ── Embedded video courses (Tier 1 — watch inside SFH) ─────── */}
      <EmbeddedCourses
        isCompleted={isCompleted}
        selectedTag={selectedTag}
        searchQuery={searchQuery}
        certificates={certificates.map(c => ({ course_key: c.course_key, certificate_id: c.certificate_id }))}
        onComplete={(id, title) => {
          markCourseComplete(id, title).then(() => getStats().then(setStats));
        }}
        onCourseComplete={handleCourseComplete}
      />

      {/* ── My certificates ──────────────────────────────────────────── */}
      {certificates.length > 0 && (
        <section className="space-y-3">
          <h3 className="text-lg font-bold flex items-center gap-2">
            <Award className="w-5 h-5 text-amber-500" /> My certificates
          </h3>
          <div className="grid gap-3 sm:grid-cols-2">
            {certificates.map(cert => (
              <Link
                key={cert.id}
                to={`/verify-certificate/${cert.certificate_id}`}
                className="tech-card border-0 rounded-2xl p-4 flex items-center gap-3 hover:ring-1 hover:ring-primary/40 transition-shadow"
              >
                <Award className="w-8 h-8 text-amber-500 shrink-0" />
                <span className="min-w-0">
                  <span className="block font-semibold truncate">{cert.course_title}</span>
                  <span className="block text-xs text-muted-foreground">
                    {new Date(cert.issued_at).toLocaleDateString('en-US', {
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric',
                    })}{' '}
                    · {cert.xp_earned} XP · ID {cert.certificate_id}
                  </span>
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* ── Course cards (rectangles, as originally) — tap to open ──── */}
      {filteredCourses.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredCourses.map(course => {
            const done = isCompleted(course.id);
            return (
              <button
                key={course.id}
                onClick={() => handleCourseClick(course)}
                className="group relative text-left tech-card border-0 rounded-2xl p-4 transition-all hover:-translate-y-0.5 hover:shadow-[0_8px_32px_hsl(var(--primary)/0.25)]"
              >
                <div
                  className={cn(
                    'absolute inset-x-0 top-0 h-1 rounded-t-2xl bg-gradient-to-r opacity-70',
                    course.category === 'Finance'
                      ? 'from-emerald-500 to-teal-400'
                      : course.category === 'Marketing'
                        ? 'from-violet-500 to-fuchsia-400'
                        : 'from-primary to-emerald-400',
                  )}
                />

                <div className="flex items-start justify-between mb-3">
                  <div
                    className={cn(
                      'w-11 h-11 rounded-xl flex items-center justify-center transition-transform group-hover:scale-105',
                      done
                        ? 'bg-gradient-to-br from-primary to-emerald-500 text-white shadow-[0_0_20px_hsl(var(--primary)/0.45)]'
                        : 'bg-primary/10 text-primary',
                    )}
                  >
                    {done ? <CheckCircle2 className="w-5 h-5" /> : <PlayCircle className="w-5 h-5" />}
                  </div>
                  <Badge
                    className={cn(
                      'bg-gradient-to-r border text-[10px] uppercase tracking-wider',
                      levelStyles[course.level],
                    )}
                  >
                    {course.level}
                  </Badge>
                </div>

                <h4 className="font-semibold text-sm sm:text-base leading-snug line-clamp-2 group-hover:text-primary transition-colors">
                  {course.title}
                </h4>
                <p className="text-xs text-muted-foreground line-clamp-2 mt-1.5">
                  {course.description}
                </p>

                <div className="flex flex-wrap gap-1 mt-2.5">
                  {course.tags.slice(0, 3).map(t => (
                    <span key={t} className="rounded-full bg-muted/50 px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                      {t}
                    </span>
                  ))}
                </div>

                <div className="flex items-center justify-between mt-4 pt-3 border-t border-border/40 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1.5">
                    <Clock className="w-3 h-3" /> {course.duration}
                  </span>
                  <span className="flex items-center gap-1 text-primary font-medium opacity-0 group-hover:opacity-100 transition-opacity">
                    {done ? 'Watch again' : 'Start'} <Zap className="w-3 h-3" />
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {filteredCourses.length === 0 && embeddedMatchCount(searchQuery, selectedTag) === 0 && (
        <div className="tech-card border-0 rounded-2xl text-center py-16 px-6">
          <BookOpen className="h-14 w-14 mx-auto mb-3 text-muted-foreground/40" />
          <h3 className="font-semibold mb-1">No courses match</h3>
          <p className="text-sm text-muted-foreground">Try a different tag or clear your search.</p>
        </div>
      )}

      {selectedCourse && (
        <CourseVideoDialog
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          course={selectedCourse}
        />
      )}
    </div>
  );
}
