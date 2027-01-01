const fs = require('fs');
const axios = require('axios');
const FormData = require('form-data');

function getAiServiceUrl() {
  return process.env.AI_SERVICE_URL || 'http://localhost:5001';
}

function createAiClient() {
  const baseUrl = getAiServiceUrl();

  return {
    async health() {
      const { data } = await axios.get(`${baseUrl}/health`, { timeout: 5000 });
      return data;
    },

    async parseResumeFile(filePath, originalName) {
      const form = new FormData();
      form.append('file', fs.createReadStream(filePath), originalName);
      const { data } = await axios.post(`${baseUrl}/parse-resume`, form, {
        headers: form.getHeaders(),
        timeout: 60000,
      });
      return data;
    },

    async parseResumeText(text) {
      const { data } = await axios.post(`${baseUrl}/parse-resume`, { text }, { timeout: 60000 });
      return data;
    },

    async analyzeMatch(payload) {
      const { data } = await axios.post(`${baseUrl}/analyze-match`, payload, { timeout: 120000 });
      return data;
    },

    async rankCandidates(payload) {
      const { data } = await axios.post(`${baseUrl}/rank-candidates`, payload, { timeout: 180000 });
      return data;
    },

    async recommendJobs(payload) {
      const { data } = await axios.post(`${baseUrl}/recommend-jobs`, payload, { timeout: 180000 });
      return data;
    },
  };
}

module.exports = { createAiClient };
