import React from 'react';
import { View, StyleSheet } from 'react-native';
import { theme } from '../../utils/theme';

const C = {
  veg: theme?.colors?.veg || '#0F8A3C',
  nonVeg: theme?.colors?.nonVeg || '#E43B4F',
};

const VegMarker = ({ isVeg, size = 14, style }) => {
  const color = isVeg !== false ? C.veg : C.nonVeg;
  const dotSize = size * 0.46;

  return (
    <View
      style={[
        styles.vegMarker,
        { width: size, height: size, borderColor: color },
        style,
      ]}
    >
      <View
        style={[
          styles.vegDot,
          {
            width: dotSize,
            height: dotSize,
            borderRadius: dotSize / 2,
            backgroundColor: color,
          },
        ]}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  vegMarker: {
    borderWidth: 1.4,
    borderRadius: 3,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
  },
  vegDot: {
    borderRadius: 2,
  },
});

export default VegMarker;
