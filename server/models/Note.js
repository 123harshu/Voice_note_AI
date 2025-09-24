// --- Imports ---
const mongoose = require('mongoose');

// --- Schema Definition ---
// This schema defines the structure of a single note document in the database.
const NoteSchema = new mongoose.Schema({
  // The transcript generated from the voice note.
  // It is a required field.
  transcript: {
    type: String,
    required: true,
  },

  // The AI-generated summary of the transcript.
  // It defaults to an empty string.
  summary: {
    type: String,
    default: '',
  },

  // The date and time when the note was created.
  // It defaults to the current date and time.
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

// --- Model Export ---
// This creates and exports the 'Note' model. MongoDB will automatically
// create a collection named 'notes' based on this model name.
module.exports = mongoose.model('Note', NoteSchema);