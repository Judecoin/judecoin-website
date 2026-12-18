# Judecoin Lab Update #20261207

Date: December 7, 2026

Category: News

## JMQ Service Node Communication Update

JudeMQ (JMQ) handles authenticated messaging between Judecoin service nodes. With this update, an incoming uptime proof triggers a refresh of the public keys that JMQ recognizes as belonging to active service nodes.

Testing exposed a startup problem in a network that grew from having no service nodes to having enough for Pulse. Block production needed the nodes to communicate, but JMQ's key list was refreshed only after a block had been added. Newly added nodes could therefore be unable to communicate, preventing Pulse from starting.

Refreshing the key list on uptime proofs breaks that dependency: nodes can establish communication as the network begins producing blocks through Pulse, without first waiting for a new block.
