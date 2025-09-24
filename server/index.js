// --- Imports ---
require('dotenv').config(); // To manage environment variables from a .env file
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const multer = require('multer'); // Middleware for handling file uploads
const axios = require('axios'); // For making requests to external APIs
const FormData = require('form-data'); // To create form-data for file uploads
const fs = require('fs'); // File system module to handle file operations
const Note = require('./models/Note'); // The Mongoose model for our notes

// --- App Setup ---
const app = express();
const upload = multer({ dest: 'uploads/' }); // Configure multer to temporarily store uploads

// --- Middleware ---
app.use(cors()); // Enable Cross-Origin Resource Sharing
app.use(express.json()); // Enable the express app to parse JSON formatted request bodies

// --- Database Connection ---
mongoose.connect(process.env.MONGO_URI)
  .then(() => console.log('MongoDB connected...'))
  .catch(err => console.error('MongoDB connection error:', err));

// --- API Routes ---

/**
 * GET /api/notes
 * Fetches all notes from the database, sorted by creation date.
 */
app.get('/api/notes', async (req, res) => {
  try {
    const notes = await Note.find().sort({ createdAt: -1 });
    res.json(notes);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching notes', error });
  }
});

/**
 * POST /api/notes/transcribe
 * Receives an audio file, sends it to a transcription API, and creates a new note.
 */
app.post('/api/notes/transcribe', upload.single('audio'), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ message: 'No audio file uploaded.' });
  }
  const audioPath = req.file.path;

  try {
    // 1. Prepare the audio file to be sent to the AI API
    const formData = new FormData();
    formData.append('file', fs.createReadStream(audioPath));
    // formData.append('model', 'whisper-1'); // Example model for OpenAI

    // 2. Call the external Speech-to-Text API
    //    !! IMPORTANT: Replace with your actual transcription API endpoint !!
    const transcriptionResponse = await axios.post('YOUR_TRANSCRIPTION_API_ENDPOINT', formData, {
      headers: {
        'Authorization': `Bearer ${process.env.AI_API_KEY}`,
        ...formData.getHeaders(),
      },
    });

    // Adjust this based on the actual response structure of your chosen API
    const transcript = transcriptionResponse.data.text; 

    // 3. Save the new note with the transcript to the database
    const newNote = new Note({ transcript });
    await newNote.save();

    res.status(201).json(newNote);
  } catch (error) {
    console.error('Error during transcription:', error.response ? error.response.data : error.message);
    res.status(500).json({ message: 'Server error during transcription' });
  } finally {
    // 4. Clean up the temporarily uploaded file
    fs.unlinkSync(audioPath);
  }
});

/**
 * PUT /api/notes/:id
 * Updates the transcript of a specific note.
 * Also clears the summary, as per the project requirements.
 */
app.put('/api/notes/:id', async (req, res) => {
  try {
    const { transcript } = req.body;
    const updatedNote = await Note.findByIdAndUpdate(
      req.params.id,
      { transcript, summary: '' }, // Clear summary on edit
      { new: true }
    );
    res.json(updatedNote);
  } catch (error) {
    res.status(500).json({ message: 'Error updating note', error });
  }
});

/**
 * DELETE /api/notes/:id
 * Deletes a specific note from the database.
 */
app.delete('/api/notes/:id', async (req, res) => {
  try {
    await Note.findByIdAndDelete(req.params.id);
    res.json({ message: 'Note deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Error deleting note', error });
  }
});

/**
 * POST /api/notes/:id/summarize
 * Generates a summary for a note's transcript using an LLM API.
 */
app.post('/api/notes/:id/summarize', async (req, res) => {
  try {
    const note = await Note.findById(req.params.id);
    if (!note) {
      return res.status(404).json({ message: 'Note not found' });
    }

    // Call the external LLM API for summarization
    // !! IMPORTANT: Replace with your actual summarization API endpoint and adjust the body !!
    const summaryResponse = await axios.post('YOUR_SUMMARIZATION_API_ENDPOINT', {
      prompt: `Please provide a short, concise summary of the following text:\n\n${note.transcript}`,
      // model: 'text-davinci-003', // Example model
      // max_tokens: 60, // Example parameter
    }, {
      headers: { 'Authorization': `Bearer ${process.env.AI_API_KEY}` },
    });

    // Adjust this based on the actual response structure of your chosen API
    const summary = summaryResponse.data.choices[0].text.trim();

    // Update the note with the new summary
    note.summary = summary;
    await note.save();

    res.json(note);
  } catch (error) {
    console.error('Error during summarization:', error.response ? error.response.data : error.message);
    res.status(500).json({ message: 'Server error during summarization' });
  }
});

// --- Server Listen ---
const PORT = process.env.PORT || 5001;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));