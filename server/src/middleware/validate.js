const { z } = require('zod');

function validate(schema) {
  return (req, res, next) => {
    try {
      schema.parse(req.body);
      next();
    } catch (err) {
      return res.status(400).json({
        error: 'Validation failed',
        details: err.errors?.map(e => ({ path: e.path.join('.'), message: e.message })),
      });
    }
  };
}

// Schemas
const registerSchema = z.object({
  email: z.string().email().optional(),
  phone: z.string().min(10).max(15).optional(),
  username: z.string().min(3).max(20).regex(/^[a-zA-Z0-9_]+$/),
  displayName: z.string().min(1).max(30),
  password: z.string().min(8).max(100),
  city: z.string().min(1).max(100),
  area: z.string().max(100).optional(),
  state: z.string().min(1).max(100),
}).refine(data => data.email || data.phone, { message: 'Email or phone required' });

const loginSchema = z.object({
  identifier: z.string().min(1), // email or phone
  password: z.string().min(1),
});

const updateProfileSchema = z.object({
  displayName: z.string().min(1).max(30).optional(),
  username: z.string().min(3).max(20).regex(/^[a-zA-Z0-9_]+$/).optional(),
  bio: z.string().max(160).optional(),
  mood: z.string().max(50).optional(),
  customStatus: z.string().max(50).optional(),
  pronouns: z.string().max(30).optional(),
  interests: z.array(z.string()).max(20).optional(),
  socialLinks: z.object({
    instagram: z.string().max(30).optional(),
    twitter: z.string().max(30).optional(),
    discord: z.string().max(40).optional(),
    github: z.string().max(40).optional(),
    youtube: z.string().max(40).optional(),
  }).optional(),
  themeColor: z.number().min(0).max(7).optional(),
  bannerIndex: z.number().min(0).max(7).optional(),
});

const createPostSchema = z.object({
  type: z.enum(['sports','gaming','anime','food','music','study','event','bikes','emergency','freelance','networking']),
  content: z.string().min(1).max(2000),
  visibility: z.enum(['area','city','state','national']).default('city'),
  eventTime: z.string().datetime().optional(),
  tags: z.array(z.string()).max(10).optional(),
  mediaUrls: z.array(z.string().url()).max(4).optional(),
});

const createEventSchema = z.object({
  title: z.string().min(1).max(100),
  description: z.string().min(1).max(2000),
  category: z.string().min(1),
  venue: z.string().max(200).optional(),
  startTime: z.string().datetime(),
  endTime: z.string().datetime().optional(),
  maxParticipants: z.number().min(2).max(10000).optional(),
});

const createCommunitySchema = z.object({
  name: z.string().min(2).max(50),
  description: z.string().max(500).optional(),
  category: z.string().min(1),
  color: z.string().max(7).optional(),
});

const sendMessageSchema = z.object({
  content: z.string().min(1).max(4000),
  type: z.enum(['text','image','video','sticker','system']).default('text'),
  mediaUrl: z.string().url().optional(),
});

const reportSchema = z.object({
  reportedUserId: z.string().uuid(),
  reason: z.enum(['harassment','spam','fake_profile','inappropriate','safety_concern','other']),
  description: z.string().max(1000).optional(),
  relatedPostId: z.string().uuid().optional(),
  relatedEventId: z.string().uuid().optional(),
});

module.exports = {
  validate,
  registerSchema,
  loginSchema,
  updateProfileSchema,
  createPostSchema,
  createEventSchema,
  createCommunitySchema,
  sendMessageSchema,
  reportSchema,
};
