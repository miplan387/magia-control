import React, { useEffect, useMemo } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  LinearProgress,
  Paper,
  Tooltip,
  Typography,
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import ArrowBackRoundedIcon from '@mui/icons-material/ArrowBackRounded';
import ArrowForwardRoundedIcon from '@mui/icons-material/ArrowForwardRounded';
import CancelRoundedIcon from '@mui/icons-material/CancelRounded';
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import EmojiEventsRoundedIcon from '@mui/icons-material/EmojiEventsRounded';
import LocalFireDepartmentRoundedIcon from '@mui/icons-material/LocalFireDepartmentRounded';
import LockRoundedIcon from '@mui/icons-material/LockRounded';
import MenuBookRoundedIcon from '@mui/icons-material/MenuBookRounded';
import QuizRoundedIcon from '@mui/icons-material/QuizRounded';
import RestartAltRoundedIcon from '@mui/icons-material/RestartAltRounded';
import WarningAmberRoundedIcon from '@mui/icons-material/WarningAmberRounded';
import {
  LESSON_FORMAT_META,
  advanceAfterCorrectAnswer,
  advanceToQuestionPhase,
  canAdvanceFromCard,
  computeStep1EvaluationSummary,
  restartStep1Session,
  selectReviewCard,
  submitConceptAnswer,
} from '../../lib/academy/evaluationEngine';
import type {
  AdminEvaluationConfig,
  ConceptLearningCard,
  Step1SessionState,
} from '../../lib/academy/evaluationEngine';

export interface Step1ConceptRunnerProps {
  cards: ConceptLearningCard[];
  session: Step1SessionState;
  evalConfig: AdminEvaluationConfig;
  onChangeSession: (next: Step1SessionState) => void;
  onGoToLab: (cardIndex?: number) => void;
  onPlaySuccessSound?: () => void;
  onPlayErrorSound?: () => void;
  onNotify?: (msg: string) => void;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

export const Step1ConceptRunner: React.FC<Step1ConceptRunnerProps> = ({
  cards,
  session,
  evalConfig,
  onChangeSession,
  onGoToLab,
  onPlaySuccessSound,
  onPlayErrorSound,
  onNotify,
}) => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';

  const formatMeta = LESSON_FORMAT_META[session.format];
  const liveSummary = useMemo(
    () => computeStep1EvaluationSummary(session, cards, evalConfig),
    [session, cards, evalConfig],
  );

  const highestMastered =
    session.masteredCardIndices.length > 0
      ? Math.max(...session.masteredCardIndices)
      : -1;
  const activeFrontierIndex = highestMastered + 1;

  const activeCard = cards[session.currentCardIndex] ?? cards[0];
  const activeQuestion =
    activeCard?.questions[session.currentQuestionIndex] ?? activeCard?.questions[0];
  const currentAttempt = activeQuestion ? session.attempts[activeQuestion.id] : undefined;
  const isCurrentQuestionSolved = Boolean(currentAttempt?.solved);
  const wrongIndices = currentAttempt?.wrongIndices ?? [];

  const progressPct = session.completed
    ? 100
    : liveSummary.totalQuestions > 0
      ? Math.round((liveSummary.solvedQuestions / liveSummary.totalQuestions) * 100)
      : 0;

  const handleSelectOption = (optionIdx: number) => {
    if (!activeCard || !activeQuestion || isCurrentQuestionSolved) return;
    if (wrongIndices.includes(optionIdx)) return;

    const result = submitConceptAnswer(session, cards, optionIdx);
    onChangeSession(result.nextState);

    if (result.isCorrect) {
      onPlaySuccessSound?.();
      if (result.cardMasteredNow) {
        onNotify?.(`✅ Concepto dominado: ${activeCard.title}`);
      }
    } else {
      onPlayErrorSound?.();
    }
  };

  // Soporte de teclado opcional (1-4 o A-D) en fase pregunta
  useEffect(() => {
    if (session.completed || session.cardStage !== 'question' || isCurrentQuestionSolved) {
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      const key = e.key.toUpperCase();
      let optIdx = -1;
      if (key === '1' || key === 'A') optIdx = 0;
      else if (key === '2' || key === 'B') optIdx = 1;
      else if (key === '3' || key === 'C') optIdx = 2;
      else if (key === '4' || key === 'D') optIdx = 3;

      if (optIdx >= 0 && optIdx < 4 && !wrongIndices.includes(optIdx)) {
        handleSelectOption(optIdx);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  if (cards.length === 0) {
    return (
      <Alert severity="info" sx={{ mb: 3, borderRadius: 3 }}>
        Esta lección aún no tiene bloques teóricos configurados para el Paso 1.
      </Alert>
    );
  }

  const handlePillClick = (idx: number) => {
    const isMastered = session.masteredCardIndices.includes(idx);
    const isClickable =
      isMastered || idx === session.currentCardIndex || idx === activeFrontierIndex;
    if (!isClickable) return;

    const baseState = session.completed ? { ...session, completed: false } : session;
    onChangeSession(selectReviewCard(baseState, idx));
  };

  const getNextButtonLabel = (): string => {
    if (!activeCard) return 'Ver resultados del Paso 1';
    if (session.currentQuestionIndex + 1 < activeCard.questions.length) {
      return 'Siguiente pregunta';
    }
    if (session.currentCardIndex + 1 < cards.length) {
      return 'Siguiente ficha';
    }
    return 'Ver resultados del Paso 1';
  };

  return (
    <Box sx={{ mb: 3, display: 'flex', flexDirection: 'column', gap: 2 }}>
      {/* ENCABEZADO DEL RUNNER */}
      <Paper
        variant="outlined"
        sx={{
          p: { xs: 2, md: 2.5 },
          borderRadius: 3.5,
          borderColor: alpha(formatMeta.color, 0.45),
          background: isDark
            ? `linear-gradient(135deg, ${alpha(formatMeta.color, 0.12)} 0%, rgba(15, 23, 42, 0.65) 100%)`
            : `linear-gradient(135deg, ${alpha(formatMeta.color, 0.1)} 0%, #FFFFFF 100%)`,
        }}
      >
        <Box
          sx={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 1.25,
            mb: 1.5,
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
            <Tooltip title={formatMeta.description} arrow>
              <Chip
                size="small"
                label={formatMeta.label}
                sx={{
                  fontWeight: 900,
                  letterSpacing: 0.3,
                  backgroundColor: formatMeta.color,
                  color: '#06131A',
                }}
              />
            </Tooltip>
            <Typography variant="subtitle2" fontWeight={800}>
              {session.completed
                ? `Completado · ${cards.length} de ${cards.length} fichas`
                : `Ficha ${session.currentCardIndex + 1} de ${cards.length}`}
            </Typography>
          </Box>

          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
            {session.currentStreak > 0 && !session.completed && (
              <Chip
                size="small"
                icon={<LocalFireDepartmentRoundedIcon sx={{ fontSize: 16 }} />}
                label={`Racha ${session.currentStreak}`}
                color="warning"
                variant="outlined"
                sx={{ fontWeight: 800 }}
              />
            )}
            <Chip
              size="small"
              icon={<EmojiEventsRoundedIcon sx={{ fontSize: 16 }} />}
              label={`Puntaje: ${liveSummary.earnedScore} / ${evalConfig.maxScore}`}
              color="primary"
              variant={isDark ? 'outlined' : 'filled'}
              sx={{ fontWeight: 900 }}
            />
          </Box>
        </Box>

        {/* Barra de progreso fluida */}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 1.75 }}>
          <LinearProgress
            variant="determinate"
            value={progressPct}
            sx={{
              flex: 1,
              height: 9,
              borderRadius: 5,
              backgroundColor: alpha(formatMeta.color, 0.18),
              '& .MuiLinearProgress-bar': {
                borderRadius: 5,
                transition: 'transform 0.4s cubic-bezier(0.22, 1, 0.36, 1)',
                background: `linear-gradient(90deg, ${formatMeta.color}, #00FF87)`,
              },
            }}
          />
          <Typography variant="caption" fontWeight={900} sx={{ minWidth: 36, textAlign: 'right' }}>
            {progressPct}%
          </Typography>
        </Box>

        {/* Píldoras navegables (1..N) */}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
          {cards.map((card, idx) => {
            const isMastered = session.masteredCardIndices.includes(idx);
            const isCurrent = !session.completed && idx === session.currentCardIndex;
            const isUnlocked = isMastered || isCurrent || idx === activeFrontierIndex;

            return (
              <Tooltip
                key={card.id}
                title={
                  isUnlocked
                    ? `Revisar Ficha ${idx + 1}: ${card.title}`
                    : 'Domina la ficha actual para desbloquear esta ficha'
                }
                arrow
              >
                <span>
                  <Button
                    size="small"
                    disabled={!isUnlocked}
                    onClick={() => handlePillClick(idx)}
                    variant={isCurrent ? 'contained' : isMastered ? 'outlined' : 'outlined'}
                    color={isMastered ? 'success' : isCurrent ? 'primary' : 'inherit'}
                    startIcon={
                      isMastered ? (
                        <CheckCircleRoundedIcon sx={{ fontSize: 15 }} />
                      ) : !isUnlocked ? (
                        <LockRoundedIcon sx={{ fontSize: 14 }} />
                      ) : undefined
                    }
                    sx={{
                      minWidth: 44,
                      px: 1.25,
                      py: 0.35,
                      borderRadius: 999,
                      fontWeight: 900,
                      fontSize: '0.78rem',
                      opacity: isUnlocked ? 1 : 0.48,
                      borderWidth: isCurrent ? 2 : 1,
                      boxShadow: isCurrent ? `0 0 12px ${alpha(formatMeta.color, 0.45)}` : 'none',
                    }}
                  >
                    {idx + 1}
                  </Button>
                </span>
              </Tooltip>
            );
          })}
        </Box>
      </Paper>

      {/* CUERPO PRINCIPAL: VISTA ENFOCADA (1 FICHA A LA VEZ) O PANTALLA FINAL */}
      {!session.completed && activeCard ? (
        <Paper
          variant="outlined"
          sx={{
            p: { xs: 2.5, md: 3.5 },
            borderRadius: 4,
            borderWidth: 1.5,
            borderColor:
              session.cardStage === 'question'
                ? alpha('#A855F7', 0.45)
                : alpha(formatMeta.color, 0.45),
            background: isDark
              ? 'rgba(9, 18, 32, 0.72)'
              : '#FFFFFF',
            display: 'flex',
            flexDirection: 'column',
            gap: 2.5,
          }}
        >
          {/* FASE LECTURA */}
          {session.cardStage === 'reading' && (
            <>
              <Box
                sx={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 1,
                }}
              >
                <Chip
                  size="small"
                  icon={<MenuBookRoundedIcon sx={{ fontSize: 16 }} />}
                  label={`Ficha ${activeCard.index + 1} · Lectura`}
                  sx={{
                    fontWeight: 800,
                    backgroundColor: alpha(formatMeta.color, 0.16),
                    color: isDark ? formatMeta.color : 'text.primary',
                    border: `1px solid ${alpha(formatMeta.color, 0.4)}`,
                  }}
                />
                {session.masteredCardIndices.includes(activeCard.index) && (
                  <Chip
                    size="small"
                    color="success"
                    icon={<CheckCircleRoundedIcon sx={{ fontSize: 16 }} />}
                    label="Concepto dominado"
                    sx={{ fontWeight: 800 }}
                  />
                )}
              </Box>

              <Typography variant="h5" fontWeight={900} sx={{ lineHeight: 1.25 }}>
                {activeCard.title}
              </Typography>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.75 }}>
                {activeCard.blocks.map((paragraph, pIdx) => (
                  <Box
                    key={pIdx}
                    sx={{
                      p: activeCard.blocks.length > 1 ? 2 : 0,
                      borderRadius: activeCard.blocks.length > 1 ? 2.5 : 0,
                      backgroundColor:
                        activeCard.blocks.length > 1
                          ? isDark
                            ? 'rgba(255,255,255,0.03)'
                            : 'rgba(15,23,42,0.025)'
                          : 'transparent',
                      borderLeft:
                        activeCard.blocks.length > 1
                          ? `3px solid ${alpha(formatMeta.color, 0.7)}`
                          : 'none',
                    }}
                  >
                    <Typography
                      variant="body1"
                      sx={{
                        fontSize: { xs: '1rem', md: '1.06rem' },
                        lineHeight: 1.78,
                        color: 'text.primary',
                      }}
                    >
                      {paragraph}
                    </Typography>
                  </Box>
                ))}
              </Box>

              <Box sx={{ display: 'flex', justifyContent: 'flex-end', pt: 0.5 }}>
                <Button
                  variant="contained"
                  color="primary"
                  size="large"
                  endIcon={<ArrowForwardRoundedIcon />}
                  onClick={() => onChangeSession(advanceToQuestionPhase(session))}
                  sx={{
                    fontWeight: 900,
                    px: 3,
                    py: 1.25,
                    borderRadius: 3,
                  }}
                >
                  ¡Entendido! Hacer Quiz
                </Button>
              </Box>
            </>
          )}

          {/* FASE PREGUNTA */}
          {session.cardStage === 'question' && activeQuestion && (
            <>
              <Box
                sx={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 1,
                }}
              >
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                  <Chip
                    size="small"
                    color="secondary"
                    icon={<QuizRoundedIcon sx={{ fontSize: 16 }} />}
                    label={
                      activeCard.questions.length > 1
                        ? `Pregunta ${session.currentQuestionIndex + 1} de ${activeCard.questions.length}`
                        : `Verificación · Ficha ${activeCard.index + 1}`
                    }
                    sx={{ fontWeight: 900 }}
                  />
                  <Typography variant="caption" color="text.secondary" fontWeight={700}>
                    {activeCard.title}
                  </Typography>
                </Box>

                <Button
                  size="small"
                  variant="text"
                  startIcon={<ArrowBackRoundedIcon />}
                  onClick={() =>
                    onChangeSession({
                      ...session,
                      cardStage: 'reading',
                    })
                  }
                  sx={{ fontWeight: 700 }}
                >
                  Releer ficha
                </Button>
              </Box>

              <Typography variant="h6" fontWeight={800} sx={{ lineHeight: 1.4 }}>
                {activeQuestion.prompt}
              </Typography>

              {/* 4 opciones grandes tipo botón */}
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.25 }}>
                {activeQuestion.options.map((optText, idx) => {
                  const isWrong = wrongIndices.includes(idx);
                  const isCorrectShown = isCurrentQuestionSolved && idx === activeQuestion.correctIndex;
                  const isDisabled = isCurrentQuestionSolved || isWrong;

                  let borderColor = isDark ? 'rgba(148,163,184,0.28)' : 'rgba(15,23,42,0.16)';
                  let bgColor = isDark ? 'rgba(15,23,42,0.45)' : '#FFFFFF';
                  if (isCorrectShown) {
                    borderColor = '#10B981';
                    bgColor = alpha('#10B981', isDark ? 0.18 : 0.12);
                  } else if (isWrong) {
                    borderColor = '#EF4444';
                    bgColor = alpha('#EF4444', isDark ? 0.14 : 0.08);
                  }

                  return (
                    <Button
                      key={idx}
                      fullWidth
                      disabled={isDisabled}
                      onClick={() => handleSelectOption(idx)}
                      sx={{
                        justifyContent: 'flex-start',
                        textAlign: 'left',
                        textTransform: 'none',
                        p: { xs: 1.5, md: 1.85 },
                        borderRadius: 3,
                        border: '2px solid',
                        borderColor,
                        backgroundColor: bgColor,
                        color: 'text.primary',
                        gap: 1.5,
                        transition: 'all 0.18s ease',
                        '&:hover': !isDisabled
                          ? {
                              borderColor: formatMeta.color,
                              backgroundColor: alpha(formatMeta.color, isDark ? 0.12 : 0.08),
                              transform: 'translateY(-1px)',
                            }
                          : {},
                        '&.MuiButton-root.Mui-disabled, &.Mui-disabled': isCorrectShown
                          ? {
                              background: '#bbf7d0',
                              backgroundColor: '#bbf7d0',
                              color: '#14532d',
                              border: '1px solid #4ade80',
                              opacity: 1,
                              cursor: 'default',
                              '& .MuiSvgIcon-root': {
                                color: '#14532d',
                              },
                            }
                          : isWrong
                            ? {
                                background: '#fecaca',
                                backgroundColor: '#fecaca',
                                color: '#7f1d1d',
                                border: '1px solid #f87171',
                                opacity: 1,
                                cursor: 'not-allowed',
                                '& .MuiSvgIcon-root': {
                                  color: '#7f1d1d',
                                },
                              }
                            : {
                                background: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(15,23,42,0.04)',
                                backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(15,23,42,0.04)',
                                color: isDark ? 'rgba(255,255,255,0.45)' : 'rgba(15,23,42,0.45)',
                                border: isDark ? '1px solid rgba(255,255,255,0.1)' : '1px solid rgba(15,23,42,0.12)',
                                opacity: 1,
                                cursor: 'default',
                              },
                      }}
                    >
                      <Box
                        sx={{
                          width: 34,
                          height: 34,
                          borderRadius: 2,
                          flexShrink: 0,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontWeight: 900,
                          fontSize: '0.9rem',
                          backgroundColor: isCorrectShown
                            ? '#16a34a'
                            : isWrong
                              ? '#dc2626'
                              : alpha(formatMeta.color, isDark ? 0.2 : 0.16),
                          color: isCorrectShown || isWrong ? '#FFFFFF' : isDark ? formatMeta.color : '#0F172A',
                        }}
                      >
                        {OPTION_LETTERS[idx]}
                      </Box>
                      <Typography variant="body1" fontWeight={isCorrectShown ? 800 : 600} sx={{ flex: 1, lineHeight: 1.45 }}>
                        {optText}
                      </Typography>
                      {isCorrectShown && <CheckCircleRoundedIcon sx={{ color: '#14532d', flexShrink: 0 }} />}
                      {isWrong && <CancelRoundedIcon sx={{ color: '#7f1d1d', flexShrink: 0 }} />}
                    </Button>
                  );
                })}
              </Box>

              {/* Feedback de error con pista y aviso de penalización */}
              {!isCurrentQuestionSolved && wrongIndices.length > 0 && (
                <Alert
                  severity="warning"
                  icon={<WarningAmberRoundedIcon />}
                  sx={{ borderRadius: 3 }}
                >
                  <Typography variant="subtitle2" fontWeight={800} gutterBottom>
                    Casi — intenta nuevamente con esta pista:
                  </Typography>
                  <Typography variant="body2" sx={{ mb: 0.75 }}>
                    {activeQuestion.hint}
                  </Typography>
                  <Typography variant="caption" color="text.secondary" fontWeight={700}>
                    Penalización aplicada: -{evalConfig.wrongAnswerPenaltyPercent}% por intento fallido en esta pregunta (piso mínimo: 0 pts).
                  </Typography>
                </Alert>
              )}

              {/* Feedback de acierto y avance directo a la siguiente ficha (sin bucle al Laboratorio) */}
              {isCurrentQuestionSolved && (() => {
                const advanceCheck = canAdvanceFromCard(session, cards, {
                  requireLabVerification: false,
                });
                return (
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                    <Alert
                      severity="success"
                      icon={<CheckCircleRoundedIcon />}
                      sx={{ borderRadius: 3 }}
                    >
                      <Typography variant="subtitle2" fontWeight={900} gutterBottom>
                        ¡Correcto! Concepto verificado
                      </Typography>
                      <Typography variant="body2">{activeQuestion.explanation}</Typography>
                    </Alert>

                    <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
                      <Button
                        variant="contained"
                        color="success"
                        size="large"
                        disabled={!advanceCheck.allowed}
                        endIcon={<ArrowForwardRoundedIcon />}
                        onClick={() =>
                          onChangeSession(
                            advanceAfterCorrectAnswer(session, cards, {
                              requireLabVerification: false,
                            }),
                          )
                        }
                        sx={{ fontWeight: 900, px: 3, py: 1.2, borderRadius: 3 }}
                      >
                        {getNextButtonLabel()}
                      </Button>
                    </Box>
                  </Box>
                );
              })()}
            </>
          )}
        </Paper>
      ) : (
        /* PANTALLA FINAL DE ESTADÍSTICAS Y RECOMPENSA VIRTUAL */
        <Paper
          variant="outlined"
          sx={{
            p: { xs: 2.5, md: 4 },
            borderRadius: 4,
            borderWidth: 2,
            borderColor: liveSummary.passed
              ? alpha('#10B981', 0.6)
              : alpha('#F59E0B', 0.65),
            background: isDark
              ? `radial-gradient(circle at 15% 15%, ${alpha(liveSummary.badge.color, 0.16)} 0%, rgba(9, 18, 32, 0.85) 60%)`
              : `radial-gradient(circle at 15% 15%, ${alpha(liveSummary.badge.color, 0.14)} 0%, #FFFFFF 65%)`,
            display: 'flex',
            flexDirection: 'column',
            gap: 2.5,
          }}
        >
          {/* Insignia virtual y estado */}
          <Box
            sx={{
              display: 'flex',
              flexDirection: { xs: 'column', sm: 'row' },
              alignItems: { xs: 'flex-start', sm: 'center' },
              justifyContent: 'space-between',
              gap: 2,
            }}
          >
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
              <Box
                sx={{
                  width: 68,
                  height: 68,
                  borderRadius: 3.5,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '2.2rem',
                  backgroundColor: alpha(liveSummary.badge.color, 0.18),
                  border: `2px solid ${liveSummary.badge.color}`,
                  boxShadow: `0 0 20px ${alpha(liveSummary.badge.color, 0.3)}`,
                  flexShrink: 0,
                }}
              >
                {liveSummary.badge.emoji}
              </Box>
              <Box>
                <Typography variant="overline" fontWeight={900} color="text.secondary" sx={{ letterSpacing: 1 }}>
                  Insignia Virtual Obtenida
                </Typography>
                <Typography variant="h5" fontWeight={900}>
                  {liveSummary.badge.title}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {liveSummary.badge.description}
                </Typography>
              </Box>
            </Box>

            <Chip
              label={liveSummary.status}
              color={liveSummary.passed ? 'success' : 'error'}
              sx={{
                fontWeight: 900,
                fontSize: '0.9rem',
                px: 1.5,
                py: 2.2,
                borderRadius: 2.5,
              }}
            />
          </Box>

          {/* Cuadrícula de estadísticas */}
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: 'repeat(2, 1fr)', md: 'repeat(4, 1fr)' },
              gap: 1.5,
            }}
          >
            <Paper variant="outlined" sx={{ p: 1.75, borderRadius: 3, textAlign: 'center' }}>
              <Typography variant="caption" color="text.secondary" fontWeight={700}>
                Puntaje Final
              </Typography>
              <Typography variant="h5" fontWeight={900} color="primary.main">
                {liveSummary.earnedScore} / {liveSummary.maxScore}
              </Typography>
            </Paper>

            <Paper variant="outlined" sx={{ p: 1.75, borderRadius: 3, textAlign: 'center' }}>
              <Typography variant="caption" color="text.secondary" fontWeight={700}>
                Porcentaje de Acierto
              </Typography>
              <Typography
                variant="h5"
                fontWeight={900}
                color={liveSummary.passed ? 'success.main' : 'warning.main'}
              >
                {liveSummary.percentage}%
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Mínimo: {liveSummary.passingPercentage}%
              </Typography>
            </Paper>

            <Paper variant="outlined" sx={{ p: 1.75, borderRadius: 3, textAlign: 'center' }}>
              <Typography variant="caption" color="text.secondary" fontWeight={700}>
                Intentos Fallidos
              </Typography>
              <Typography variant="h5" fontWeight={900}>
                {liveSummary.totalWrongAttempts}
              </Typography>
            </Paper>

            <Paper variant="outlined" sx={{ p: 1.75, borderRadius: 3, textAlign: 'center' }}>
              <Typography variant="caption" color="text.secondary" fontWeight={700}>
                Mejor Racha
              </Typography>
              <Typography variant="h5" fontWeight={900} color="warning.main">
                {liveSummary.bestStreak} 🔥
              </Typography>
            </Paper>
          </Box>

          {/* Mensaje y acciones según APROBADO / REPROBADO */}
          {liveSummary.passed ? (
            <>
              <Alert severity="success" sx={{ borderRadius: 3 }}>
                <strong>¡Excelente trabajo!</strong> Superaste el Paso 1 ({formatMeta.label}) con{' '}
                <strong>{liveSummary.percentage}%</strong>. Ahora lleva estos conceptos a la práctica en el Laboratorio Virtual.
              </Alert>

              <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                <Button
                  variant="contained"
                  color="primary"
                  size="large"
                  endIcon={<ArrowForwardRoundedIcon />}
                  onClick={() => onGoToLab()}
                  sx={{ fontWeight: 900, borderRadius: 2.5 }}
                >
                  Avanzar al Paso 2 · Laboratorio
                </Button>
              </Box>
            </>
          ) : (
            <>
              <Alert severity="warning" sx={{ borderRadius: 3 }}>
                <Typography variant="subtitle2" fontWeight={900} gutterBottom>
                  Aún no alcanzas el mínimo aprobatorio ({liveSummary.passingPercentage}%).
                </Typography>
                {liveSummary.conceptsToReinforce.length > 0 ? (
                  <>
                    <Typography variant="body2" sx={{ mb: 1 }}>
                      Refuerza estos conceptos antes de repetir la lección:
                    </Typography>
                    <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
                      {liveSummary.conceptsToReinforce.map((item) => (
                        <li key={item.cardIndex}>
                          <Typography variant="body2" fontWeight={700}>
                            Ficha {item.cardIndex + 1}: {item.title}{' '}
                            <Typography component="span" variant="caption" color="text.secondary">
                              ({item.wrongAttempts}{' '}
                              {item.wrongAttempts === 1 ? 'intento fallido' : 'intentos fallidos'})
                            </Typography>
                          </Typography>
                        </li>
                      ))}
                    </Box>
                  </>
                ) : (
                  <Typography variant="body2">
                    Repasa las fichas de la lección e intenta responder sin penalizaciones para aprobar.
                  </Typography>
                )}
              </Alert>

              <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                <Button
                  variant="outlined"
                  color="primary"
                  onClick={() => onGoToLab()}
                  sx={{ fontWeight: 800, borderRadius: 2.5 }}
                >
                  🔬 Practicar en el Laboratorio
                </Button>
                <Button
                  variant="contained"
                  color="warning"
                  size="large"
                  startIcon={<RestartAltRoundedIcon />}
                  onClick={() => {
                    onChangeSession(restartStep1Session(session));
                    onNotify?.('🔄 Lección reiniciada. ¡Vamos por esa aprobación!');
                  }}
                  sx={{ fontWeight: 900, borderRadius: 2.5 }}
                >
                  Repetir lección
                </Button>
              </Box>
            </>
          )}
        </Paper>
      )}
    </Box>
  );
};
