import React from 'react';
import {Pressable, Text, View} from 'react-native';
import {palette} from '../theme/palette';
import {Issue, IssueStatus} from '../types/models';
import {statusText} from '../utils/formatters';
import {SmallDelete} from './Buttons';
import {styles} from './styles';

export function Metric({label, value, tone}: {label: string; value: string; tone: 'teal' | 'blue' | 'orange'}) {
  const color = tone === 'blue' ? palette.blue : tone === 'orange' ? palette.orange : palette.teal;
  return (
    <View style={styles.metric}>
      <Text style={[styles.metricValue, {color}]}>{value}</Text>
      <Text style={styles.metricLabel}>{label}</Text>
    </View>
  );
}

export function QuickAction({title, body, onPress}: {title: string; body: string; onPress: () => void}) {
  return (
    <Pressable style={styles.quickCard} onPress={onPress}>
      <Text style={styles.quickTitle}>{title}</Text>
      <Text style={styles.quickBody}>{body}</Text>
    </Pressable>
  );
}

export function IssueCard({issue, onDelete}: {issue: Issue; onDelete?: () => void}) {
  return (
    <View style={styles.card}>
      <View style={styles.rowBetween}>
        <Text style={styles.cardTitle}>{issue.title}</Text>
        <StatusChip status={issue.status} />
      </View>
      <Text style={styles.cardText}>{issue.content}</Text>
      <View style={styles.tagRow}>
        <Tag label={issue.issueType || 'TYPE'} />
        <Tag label={issue.priority || 'NORMAL'} tone={issue.priority === 'HIGH' ? 'orange' : 'blue'} />
        {issue.location ? <Tag label={issue.location} tone="muted" /> : null}
      </View>
      <Text style={styles.metaText}>담당자: {issue.assigneeName || '미지정'}</Text>
      {onDelete && <SmallDelete onPress={onDelete} />}
    </View>
  );
}

function StatusChip({status}: {status: IssueStatus}) {
  const color =
    status === 'OPEN'
      ? palette.orange
      : status === 'IN_PROGRESS'
        ? palette.teal
        : status === 'RESOLVED'
          ? palette.blue
          : palette.muted;

  return (
    <View style={[styles.statusChip, {backgroundColor: color}]}>
      <Text style={styles.statusText}>{statusText(status)}</Text>
    </View>
  );
}

function Tag({label, tone = 'teal'}: {label: string; tone?: 'teal' | 'blue' | 'orange' | 'muted'}) {
  const bg =
    tone === 'blue'
      ? '#E8F2FF'
      : tone === 'orange'
        ? '#FFF1E7'
        : tone === 'muted'
          ? '#EEF2F1'
          : '#E4F7F5';
  const color =
    tone === 'blue'
      ? palette.blue
      : tone === 'orange'
        ? palette.orange
        : tone === 'muted'
          ? palette.muted
          : palette.tealDark;

  return (
    <View style={[styles.tag, {backgroundColor: bg}]}>
      <Text style={[styles.tagText, {color}]}>{label}</Text>
    </View>
  );
}
