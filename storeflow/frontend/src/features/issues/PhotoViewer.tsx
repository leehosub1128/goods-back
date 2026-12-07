import React from 'react';
import {Image, Modal, Pressable, Text, View} from 'react-native';
import {issueStyles} from './workspaceStyles';

type Props = {readonly uri: string | null; readonly onClose: () => void};

export function PhotoViewer({uri, onClose}: Props) {
  return (
    <Modal animationType="fade" onRequestClose={onClose} transparent visible={uri !== null}>
      <View accessibilityViewIsModal style={issueStyles.viewer}>
        {uri ? <Image accessibilityLabel="확대 사진" resizeMode="contain" source={{uri}} style={issueStyles.viewerImage} /> : null}
        <Pressable accessibilityLabel="사진 닫기" accessibilityRole="button" onPress={onClose} style={issueStyles.viewerClose}>
          <Text style={issueStyles.viewerCloseText}>닫기</Text>
        </Pressable>
      </View>
    </Modal>
  );
}
