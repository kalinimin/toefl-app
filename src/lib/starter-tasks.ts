import type { TaskFile } from './types';
import type { Storage } from './storage';
import seedShadows from '../../content/reading/seed-shadows.json';
import soundMaps from '../../content/reading/sound-maps.json';
import repairCafe from '../../content/reading/repair-cafe.json';
import archiveBooking from '../../content/reading/archive-booking.json';
import countingBikes from '../../content/reading/counting-bikes.json';
import museumLabels from '../../content/reading/museum-labels.json';
import atTheHelpDesk from '../../content/listening/at-the-help-desk.json';
import betweenClasses from '../../content/listening/between-classes.json';
import posterSession from '../../content/listening/poster-session.json';
import surveyPilot from '../../content/listening/survey-pilot.json';
import gardenVolunteers from '../../content/listening/garden-volunteers.json';
import reserveShelf from '../../content/listening/reserve-shelf.json';
import aQuietRoom from '../../content/listening/a-quiet-room.json';
import lostReceipts from '../../content/listening/lost-receipts.json';
import campusQuestions from '../../content/writing/campus-questions.json';
import projectReplies from '../../content/writing/project-replies.json';
import fieldTripEmail from '../../content/writing/field-trip-email.json';
import captionEmail from '../../content/writing/caption-email.json';
import sharedWorkshop from '../../content/writing/shared-workshop.json';
import repairGrants from '../../content/writing/repair-grants.json';
import studioTour from '../../content/speaking/studio-tour.json';
import archiveTour from '../../content/speaking/archive-tour.json';
import learningASkill from '../../content/speaking/learning-a-skill.json';
import publicSpaces from '../../content/speaking/public-spaces.json';
import foundation01Routine from '../../content/foundations/01-routine.json';
import foundation02Asking from '../../content/foundations/02-asking.json';
import foundation03MissedBus from '../../content/foundations/03-missed-bus.json';
import foundation04LibraryDesk from '../../content/foundations/04-library-desk.json';
import foundation05Lunch from '../../content/foundations/05-lunch.json';
import foundation06QuietRoute from '../../content/foundations/06-quiet-route.json';
import foundation07OpenAfternoon from '../../content/foundations/07-open-afternoon.json';
import foundation08Rules from '../../content/foundations/08-rules.json';
import foundation09FirstShift from '../../content/foundations/09-first-shift.json';
import foundation10SinceMonday from '../../content/foundations/10-since-monday.json';
import foundation11StudyPartners from '../../content/foundations/11-study-partners.json';
import foundation12EveningClasses from '../../content/foundations/12-evening-classes.json';
import foundation13BookJourney from '../../content/foundations/13-book-journey.json';
import foundation14RoomForIdeas from '../../content/foundations/14-room-for-ideas.json';
import foundation15SharedBikes from '../../content/foundations/15-shared-bikes.json';
import foundation16FinalInterview from '../../content/foundations/16-final-interview.json';

// Metro bundles these JSON files so the starter collection is available on first launch.
export const starterTasks = [
  seedShadows,
  soundMaps,
  repairCafe,
  archiveBooking,
  countingBikes,
  museumLabels,
  atTheHelpDesk,
  betweenClasses,
  posterSession,
  surveyPilot,
  gardenVolunteers,
  reserveShelf,
  aQuietRoom,
  lostReceipts,
  campusQuestions,
  projectReplies,
  fieldTripEmail,
  captionEmail,
  sharedWorkshop,
  repairGrants,
  studioTour,
  archiveTour,
  learningASkill,
  publicSpaces,
  foundation01Routine,
  foundation02Asking,
  foundation03MissedBus,
  foundation04LibraryDesk,
  foundation05Lunch,
  foundation06QuietRoute,
  foundation07OpenAfternoon,
  foundation08Rules,
  foundation09FirstShift,
  foundation10SinceMonday,
  foundation11StudyPartners,
  foundation12EveningClasses,
  foundation13BookJourney,
  foundation14RoomForIdeas,
  foundation15SharedBikes,
  foundation16FinalInterview,
] as TaskFile[];

// Synchronization still sees only downloaded versions. A remote task with the same
// id overrides its bundled copy until it is removed from the external catalog.
export function withStarterTasks(storage: Storage): Storage {
  async function bundledOnly() {
    const ids = new Set((await storage.listTaskVersions()).map((task) => task.id));
    return starterTasks.filter((task) => !ids.has(task.id));
  }

  return {
    ...storage,
    async countBySection() {
      const [counts, bundled] = await Promise.all([storage.countBySection(), bundledOnly()]);
      for (const { section } of bundled) counts[section] = (counts[section] ?? 0) + 1;
      return counts;
    },
    async listTasks(section) {
      const [rows, bundled] = await Promise.all([storage.listTasks(section), bundledOnly()]);
      for (const task of bundled.filter((item) => item.section === section)) {
        const { id, type, cefr, version, topic } = task;
        rows.push({ id, type, section, cefr, version, topic, practice: 1, attempts: 0, best: null });
      }
      return rows.sort((a, b) => a.cefr.localeCompare(b.cefr) || a.id.localeCompare(b.id));
    },
    async getTask(id) {
      return await storage.getTask(id) ?? starterTasks.find((task) => task.id === id) ?? null;
    },
  };
}
