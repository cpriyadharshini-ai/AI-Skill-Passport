import React from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../api.js';
import { Alert, Loading, useLoad } from '../components/ui.jsx';
import PassportView from '../components/PassportView.jsx';

export default function StudentPassport() {
  const { studentId } = useParams();
  const { data, error, loading } = useLoad(() => api(`/passport/student/${studentId}`), [studentId]);
  if (loading) return <Loading />;
  if (error) return <Alert>{error}</Alert>;
  return <><h1>Candidate passport</h1><PassportView passport={data.passport} /></>;
}
