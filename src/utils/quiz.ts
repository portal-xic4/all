import type { QuizAnswer, QuizQuestion, QuizQuestionType } from '../types';

type ChoiceQuestion = Extract<QuizQuestion, { options: unknown[] }>;

export function getQuizQuestionType(question: QuizQuestion): QuizQuestionType {
  return question.type ?? 'multiple-choice';
}

export function isChoiceQuestion(question: QuizQuestion): question is ChoiceQuestion {
  return 'options' in question;
}

export function hasQuizAnswer(question: QuizQuestion, answer: QuizAnswer | undefined): boolean {
  if (answer === undefined) return false;

  switch (question.type) {
    case undefined:
    case 'multiple-choice':
      return typeof answer === 'number' && answer >= 0 && answer < question.options.length;
    case 'multiple-select':
      return (
        typeof answer === 'object' &&
        answer !== null &&
        'kind' in answer &&
        answer.kind === 'multiple-select' &&
        answer.selectedIndices.length > 0
      );
    case 'matching':
      return (
        typeof answer === 'object' &&
        answer !== null &&
        'kind' in answer &&
        answer.kind === 'matching' &&
        answer.selectedIndices.some((index) => index !== null)
      );
    case 'short-answer':
      return typeof answer === 'string' && answer.trim().length > 0;
    case 'true-false':
      return typeof answer === 'boolean';
    case 'true-false-complex':
      return (
        typeof answer === 'object' &&
        answer !== null &&
        'kind' in answer &&
        answer.kind === 'true-false-complex' &&
        answer.values.some((value) => value !== null)
      );
  }
}

function isIndexSetEqual(selected: number[], correct: number[]): boolean {
  const sortedSelected = [...selected].sort((a, b) => a - b);
  const sortedCorrect = [...correct].sort((a, b) => a - b);
  return sortedSelected.length === sortedCorrect.length &&
    sortedSelected.every((value, index) => value === sortedCorrect[index]);
}

function normalizeShortAnswer(value: string): string {
  return value.trim().replace(/\s+/g, ' ').toLocaleLowerCase('id-ID');
}

export function isQuizAnswerCorrect(question: QuizQuestion, answer: QuizAnswer | undefined): boolean {
  if (!hasQuizAnswer(question, answer)) return false;

  switch (question.type) {
    case undefined:
    case 'multiple-choice':
      return typeof answer === 'number' && answer === question.correctIndex;
    case 'multiple-select':
      return (
        typeof answer === 'object' &&
        answer !== null &&
        'kind' in answer &&
        answer.kind === 'multiple-select' &&
        isIndexSetEqual(answer.selectedIndices, question.correctIndices)
      );
    case 'matching':
      return (
        typeof answer === 'object' &&
        answer !== null &&
        'kind' in answer &&
        answer.kind === 'matching' &&
        answer.selectedIndices.length === question.correctMatches.length &&
        answer.selectedIndices.every((index, itemIndex) => index === question.correctMatches[itemIndex])
      );
    case 'short-answer':
      return (
        typeof answer === 'string' &&
        question.acceptedAnswers.some(
          (acceptedAnswer) => normalizeShortAnswer(answer) === normalizeShortAnswer(acceptedAnswer),
        )
      );
    case 'true-false':
      return typeof answer === 'boolean' && answer === question.correctAnswer;
    case 'true-false-complex':
      return (
        typeof answer === 'object' &&
        answer !== null &&
        'kind' in answer &&
        answer.kind === 'true-false-complex' &&
        answer.values.length === question.statements.length &&
        answer.values.every((value, index) => value === question.statements[index].correctAnswer)
      );
  }
}

function formatOption(question: ChoiceQuestion, index: number): string {
  const option = question.options[index];
  return option ? `${option.label}. ${option.text}` : 'Belum dijawab';
}

export function formatQuizAnswer(question: QuizQuestion, answer: QuizAnswer | undefined): string {
  switch (question.type) {
    case undefined:
    case 'multiple-choice':
      return typeof answer === 'number' && isChoiceQuestion(question)
        ? formatOption(question, answer)
        : 'Belum dijawab';
    case 'multiple-select':
      return typeof answer === 'object' &&
        answer !== null &&
        'kind' in answer &&
        answer.kind === 'multiple-select'
        ? answer.selectedIndices.map((index) => formatOption(question, index)).join('; ') || 'Belum dijawab'
        : 'Belum dijawab';
    case 'matching':
      return typeof answer === 'object' &&
        answer !== null &&
        'kind' in answer &&
        answer.kind === 'matching'
        ? question.matchingItems
            .map((item, index) => `${item} → ${question.matchingOptions[answer.selectedIndices[index] ?? -1] || 'Belum dijawab'}`)
            .join('; ')
        : 'Belum dijawab';
    case 'short-answer':
      return typeof answer === 'string' && answer.trim() ? answer.trim() : 'Belum dijawab';
    case 'true-false':
      return typeof answer === 'boolean' ? (answer ? 'Benar' : 'Salah') : 'Belum dijawab';
    case 'true-false-complex':
      return typeof answer === 'object' &&
        answer !== null &&
        'kind' in answer &&
        answer.kind === 'true-false-complex'
        ? question.statements
            .map((statement, index) => `${statement.text}: ${answer.values[index] === null ? 'Belum dijawab' : answer.values[index] ? 'Benar' : 'Salah'}`)
            .join('; ')
        : 'Belum dijawab';
  }
}

export function formatCorrectQuizAnswer(question: QuizQuestion): string {
  switch (question.type) {
    case undefined:
    case 'multiple-choice':
      return formatOption(question, question.correctIndex);
    case 'multiple-select':
      return question.correctIndices.map((index) => formatOption(question, index)).join('; ');
    case 'matching':
      return question.matchingItems
        .map((item, index) => `${item} → ${question.matchingOptions[question.correctMatches[index]]}`)
        .join('; ');
    case 'short-answer':
      return question.acceptedAnswers.join(' / ');
    case 'true-false':
      return question.correctAnswer ? 'Benar' : 'Salah';
    case 'true-false-complex':
      return question.statements
        .map((statement) => `${statement.text}: ${statement.correctAnswer ? 'Benar' : 'Salah'}`)
        .join('; ');
  }
}
