import { GATE_2027_SYLLABUS_SEED } from '@gate-os/shared';
import { TopicNodeModel } from '../models/TopicNode.js';
import { Types } from 'mongoose';

export async function seedSyllabusForUser(userId: Types.ObjectId | string): Promise<number> {
  const existingCount = await TopicNodeModel.countDocuments({ userId });
  if (existingCount > 0) return existingCount;

  const docs = GATE_2027_SYLLABUS_SEED.map((item) => ({
    userId,
    clientUuid: item.clientUuid,
    subjectCode: item.subjectCode,
    track: item.track,
    paperTags: item.paperTags,
    syllabusStatus: item.syllabusStatus,
    title: item.title,
    subtag: item.subtag,
    examWeight: item.examWeight,
    status: 'NOT_STARTED',
    confidence: 3,
    confidenceHistory: [],
    fsrs: {
      stabilityDays: 1.5,
      difficulty: 4.4,
      reviewCount: 0,
      lapses: 0,
      lastReviewedAt: null,
      nextReviewAt: null,
    },
    stats: {
      pyqsSolved: 0,
      pyqsCorrect: 0,
      mockQsAttempted: 0,
      mockQsCorrect: 0,
    },
    microNoteMarkdown: item.microNoteMarkdown,
    lastBlurtingText: '',
  }));

  await TopicNodeModel.insertMany(docs, { ordered: false });
  return docs.length;
}
