'use strict';

const React = require('react');

module.exports = {
  ActivityIndicator: 'ActivityIndicator',
  Image: 'Image',
  Pressable: props => React.createElement('View', {...props, accessible: true}),
  ScrollView: 'ScrollView',
  Text: 'Text',
  TextInput: 'TextInput',
  View: 'View',
  StyleSheet: {
    create: styles => styles,
    flatten: style => style,
  },
};
