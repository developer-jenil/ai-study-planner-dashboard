const mongoose = require('mongoose');

const DATE_STR_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const TaskSchema = new mongoose.Schema({
  title: {
    type: String,
    required: [true, 'Task title is required'],
  },
  priority: {
    type: String,
    enum: ['low', 'medium', 'high'],
    default: 'medium',
  },
  deadline: {
    type: Date,
  },
  subject: {
    type: String,
  },
  description: {
    type: String,
  },
  note: {
    type: String,
    default: '',
  },
  dailyNotes: {
    type: Map,
    of: String,
    default: {},
    validate: {
      validator: (map) => {
        if (!map) return true;
        const keys = map instanceof Map ? Array.from(map.keys()) : Object.keys(map);
        return keys.every((k) => DATE_STR_REGEX.test(k));
      },
      message: 'dailyNotes keys must be in YYYY-MM-DD format',
    },
  },
  completed: {
    type: Boolean,
    default: false,
  },
  completedAt: {
    type: Date,
  },
  isDaily: {
    type: Boolean,
    default: false,
  },
  startDate: {
    type: String,
    validate: {
      validator: (v) => !v || DATE_STR_REGEX.test(v),
      message: 'startDate must be in YYYY-MM-DD format',
    },
  },
  endDate: {
    type: String,
    validate: {
      validator: (v) => !v || DATE_STR_REGEX.test(v),
      message: 'endDate must be in YYYY-MM-DD format',
    },
  },
  completedDates: {
    type: [String],
    default: [],
    validate: {
      validator: (arr) => Array.isArray(arr) && arr.every((d) => DATE_STR_REGEX.test(d)),
      message: 'completedDates entries must be in YYYY-MM-DD format',
    },
  },
  dismissed: {
    type: Boolean,
    default: false,
  },
  dismissedAt: {
    type: String,
    validate: {
      validator: (v) => !v || DATE_STR_REGEX.test(v),
      message: 'dismissedAt must be in YYYY-MM-DD format',
    },
  },
  createdAt: {
    type: Date,
    default: Date.now,
  }
});

// Avoid having default _id virtual mappings clash, we will expose id representation
TaskSchema.virtual('id').get(function() {
  return this._id.toHexString();
});
TaskSchema.set('toJSON', { virtuals: true });
TaskSchema.set('toObject', { virtuals: true });

const StudyDataSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    unique: true, // One dashboard input/data profile per user
  },
  tasks: [TaskSchema],
  pomodoroSettings: {
    workDuration: {
      type: Number,
      default: 1500, // 25 minutes in seconds
    },
    breakDuration: {
      type: Number,
      default: 300, // 5 minutes in seconds
    }
  }
}, {
  timestamps: true
});

// Add indexes on fields queried, filtered, or sorted by the application
StudyDataSchema.index({ "tasks.completed": 1 });
StudyDataSchema.index({ "tasks.priority": 1 });
StudyDataSchema.index({ "tasks.subject": 1 });
StudyDataSchema.index({ "tasks.deadline": 1 });
StudyDataSchema.index({ "tasks.isDaily": 1 });
StudyDataSchema.index({ "tasks.createdAt": -1 });

module.exports = mongoose.model('StudyData', StudyDataSchema);
