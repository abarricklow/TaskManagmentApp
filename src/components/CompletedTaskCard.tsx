import { useEffect, useState } from 'react';
import type { ComponentRef, RefObject } from 'react';
import { Animated, PanResponder, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { CompletedTask } from '../db/task-completion';
import { Colors, FontSizes, IconSizes, Spacing } from '../styles/theme';

export type DragScrollMetrics = {
  offset: number;
  viewportTop: number;
  viewportHeight: number;
  contentHeight: number;
};

type Props = {
  task: CompletedTask;
  disabled: boolean;
  scrollRef: RefObject<ComponentRef<typeof ScrollView> | null>;
  scrollMetrics: RefObject<DragScrollMetrics>;
  onGestureStart: () => void;
  onGestureEnd: () => void;
  onDragStart: () => void;
  onDragEnd: (x: number, y: number) => void;
  onDragCancel: () => void;
  onRestore: () => void;
};

function createDragController(initial: Props, setDragging: (dragging: boolean) => void) {
  let latest = initial;
  let timer: ReturnType<typeof setInterval> | null = null;
  const translation = new Animated.ValueXY();
  let startOffset = 0;
  let startX = 0;
  let startY = 0;
  let x = 0;
  let y = 0;
  let active = false;
  let engaged = false;

  const stop = () => {
    if (timer) clearInterval(timer);
    timer = null;
    translation.setValue({ x: 0, y: 0 });
    setDragging(false);
    if (engaged) {
      engaged = false;
      latest.onGestureEnd();
    }
  };
  const updatePosition = () => {
    translation.setValue({
      x: x - startX,
      y: y - startY + latest.scrollMetrics.current.offset - startOffset,
    });
  };

  const responder = PanResponder.create({
    onStartShouldSetPanResponder: () => !latest.disabled,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: (event) => {
      engaged = true;
      latest.onGestureStart();
      startX = x = event.nativeEvent.pageX;
      startY = y = event.nativeEvent.pageY;
      startOffset = latest.scrollMetrics.current.offset;
      active = false;
      latest.scrollRef.current?.measureInWindow((_left, top, _width, height) => {
        latest.scrollMetrics.current.viewportTop = top;
        latest.scrollMetrics.current.viewportHeight = height;
      });
    },
    onPanResponderMove: (event) => {
      x = event.nativeEvent.pageX;
      y = event.nativeEvent.pageY;
      if (!active && Math.hypot(x - startX, y - startY) >= 6) {
        active = true;
        setDragging(true);
        latest.onDragStart();
        timer = setInterval(() => {
          const metrics = latest.scrollMetrics.current;
          const relativeY = y - metrics.viewportTop;
          let delta = 0;
          if (relativeY >= 0 && relativeY < 60) delta = -12;
          if (relativeY <= metrics.viewportHeight && relativeY > metrics.viewportHeight - 60) delta = 12;
          if (delta) {
            const next = Math.max(0, Math.min(
              metrics.contentHeight - metrics.viewportHeight,
              metrics.offset + delta
            ));
            metrics.offset = next;
            latest.scrollRef.current?.scrollTo({ y: next, animated: false });
          }
          updatePosition();
        }, 40);
      }
      if (active) updatePosition();
    },
    onPanResponderRelease: (event) => {
      const wasActive = active;
      active = false;
      stop();
      if (wasActive) latest.onDragEnd(event.nativeEvent.pageX, event.nativeEvent.pageY);
    },
    onPanResponderTerminate: () => {
      const wasActive = active;
      active = false;
      stop();
      if (wasActive) latest.onDragCancel();
    },
  });
  return {
    responder,
    translation,
    update: (props: Props) => { latest = props; },
    dispose: () => {
      if (timer) clearInterval(timer);
      if (engaged) latest.onGestureEnd();
    },
  };
}

export function CompletedTaskCard(props: Props) {
  const [dragging, setDragging] = useState(false);
  const [drag] = useState(() => createDragController(props, setDragging));

  useEffect(() => {
    drag.update(props);
  }, [drag, props]);

  useEffect(() => () => drag.dispose(), [drag]);

  return (
    <Animated.View style={[styles.card, dragging && styles.dragging, { transform: drag.translation.getTranslateTransform() }]}>
      <View
        {...drag.responder.panHandlers}
        accessibilityLabel={`Drag ${props.task.name} to the open tasks list`}
        style={styles.dragArea}
      >
        <MaterialCommunityIcons name="drag" size={IconSizes.medium} color={Colors.primary} />
        <View style={styles.details}>
          <Text style={styles.name}>{props.task.name}</Text>
          <Text style={styles.metadata}>{props.task.categoryName ?? 'No category'}</Text>
        </View>
      </View>
      <Pressable
        accessibilityLabel={`Restore ${props.task.name} to open tasks`}
        accessibilityRole="button"
        accessibilityState={{ disabled: props.disabled }}
        disabled={props.disabled}
        onPress={props.onRestore}
        style={({ pressed }) => [styles.restore, (pressed || props.disabled) && styles.pressed]}
      >
        <MaterialCommunityIcons name="restore" size={IconSizes.medium} color={Colors.primary} />
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderColor: Colors.border,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    padding: Spacing.md,
  },
  dragging: {
    elevation: 8,
    opacity: 0.9,
    zIndex: 10,
  },
  dragArea: {
    alignItems: 'center',
    cursor: 'pointer',
    flex: 1,
    flexDirection: 'row',
    gap: Spacing.sm,
    ...Platform.select({ web: { touchAction: 'none' } }),
  },
  details: {
    flex: 1,
    gap: Spacing.xs,
  },
  name: {
    color: Colors.text,
    fontSize: FontSizes.body,
  },
  metadata: {
    color: Colors.textSecondary,
    fontSize: FontSizes.small,
  },
  restore: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
    minWidth: 44,
  },
  pressed: {
    opacity: 0.5,
  },
});
